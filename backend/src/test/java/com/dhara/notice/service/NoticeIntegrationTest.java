package com.dhara.notice.service;

import com.dhara.document.service.DocumentRequirementService;
import com.dhara.document.storage.FileStorageService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.*;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"dhara.grievances.provision-demo=false","dhara.financial.provision-demo=false","dhara.field.provision-demo=false"})
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@EnabledIfEnvironmentVariable(named="DHARA_RUN_DB_TESTS",matches="true")
class NoticeIntegrationTest {
    private static final String HEADER="X-Demo-User-Id";
    private static final Path ROOT=storageRoot();
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired NoticeService notices;
    @MockitoBean DocumentRequirementService documents;
    @MockitoSpyBean FileStorageService storage;

    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        registry.add("dhara.documents.storage-path",ROOT::toString);
    }

    private static Path storageRoot() {
        try { return Files.createTempDirectory("dhara-notice-test-"); }
        catch (java.io.IOException exception) { throw new IllegalStateException(exception); }
    }

    @Test
    void provisionsPrimaryPdfAndLinksIdempotentlyAndShowsOnlyEligiblePublicRecords() throws Exception {
        notices.provision("DHARA-MP-2026-000001",true);
        notices.provision("DHARA-MP-2026-000002",false);
        var primary=data(mvc.perform(get("/api/applications/1/notices")).andExpect(status().isOk()));
        assertThat(primary.size()).isEqualTo(11);
        long id=primary.get(0).path("id").asLong();
        mvc.perform(get("/api/notices/{id}/associations",id)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.parcels.length()").value(48))
                .andExpect(jsonPath("$.data.documents[0].document_version_id").isNumber());
        byte[] content=mvc.perform(get("/api/notices/{id}/preview",id)).andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition",containsString("inline"))).andReturn().getResponse().getContentAsByteArray();
        try(var pdf=Loader.loadPDF(content)) {
            assertThat(new PDFTextStripper().getText(pdf)).contains(NoticePdfService.DISCLAIMER,"Indore Western Bypass Expansion","DHARA-MP-2026-000001");
        }
        mvc.perform(get("/api/notices/{id}/download",id)).andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition",containsString("attachment")));
        mvc.perform(get("/api/public/notices").param("search","DHARA-MP-2026-000001")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(0));
        var publicPage=data(mvc.perform(get("/api/public/notices").param("district","Dewas").param("size","1")
                .param("typeCode","GENERAL_PUBLIC_NOTICE")).andExpect(status().isOk()));
        assertThat(publicPage.path("total").asInt()).isEqualTo(1);
        var reference=publicPage.path("items").get(0).path("reference").asText();
        mvc.perform(get("/api/public/notices/{reference}/download",reference)).andExpect(status().isOk())
                .andExpect(content().contentType("application/pdf"));
        mvc.perform(get("/api/public/notices").param("district","Dewas").param("page","1").param("size","1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.items.length()").value(0));
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk()).andExpect(content().string(containsString("/api/notices/{id}/publish")));
    }

    @Test
    @Transactional
    void rejectsStaleDecisionsAndSupportsRevisionPublicationReplacementAndWithdrawal() throws Exception {
        var n=create(2,"GENERAL_PUBLIC_NOTICE");
        long id=n.path("id").asLong();
        action(id,"approve",1,0,null).andExpect(status().isConflict());
        action(id,"submit-review",1,0,null).andExpect(status().isOk());
        action(id,"approve",1,0,null).andExpect(status().isConflict());
        action(id,"reject",1,1,null).andExpect(status().isBadRequest());
        action(id,"reject",1,1,"Edit the simulated wording.").andExpect(status().isOk());
        revise(id,1,2,"Updated").andExpect(status().isOk()).andExpect(jsonPath("$.data.current_version").value(2));
        action(id,"submit-review",2,3,null).andExpect(status().isOk());
        action(id,"approve",2,4,null).andExpect(status().isOk());
        publish(id,2,5,List.of("DHARA_PUBLIC_PORTAL"), Map.of("effectiveDate","2000-01-01")).andExpect(status().isBadRequest());
        publish(id,2,5,List.of("DHARA_PUBLIC_PORTAL"),Map.of()).andExpect(status().isOk());
        publish(id,2,5,List.of("DHARA_PUBLIC_PORTAL"),Map.of()).andExpect(status().isConflict());
        mvc.perform(get("/api/notices/{id}/versions/1/download",id)).andExpect(status().isOk());
        var replacement=data(revise(id,2,6,"Replacement").andExpect(status().isOk()));
        long newer=replacement.path("id").asLong();
        assertThat(newer).isNotEqualTo(id);
        mvc.perform(get("/api/notices/{id}",id)).andExpect(jsonPath("$.data.status").value("PUBLISHED"));
        action(newer,"submit-review",1,0,null).andExpect(status().isOk());
        action(newer,"approve",1,1,null).andExpect(status().isOk());
        publish(newer,1,2,List.of("DHARA_PUBLIC_PORTAL"),Map.of()).andExpect(status().isOk());
        mvc.perform(get("/api/notices/{id}",id)).andExpect(jsonPath("$.data.status").value("SUPERSEDED"));
        mvc.perform(get("/api/notices/{id}/publications",id)).andExpect(jsonPath("$.data.length()").value(1));
        action(newer,"withdraw",1,3,null).andExpect(status().isBadRequest());
        action(newer,"withdraw",1,3,"Withdraw the demonstration record.").andExpect(status().isOk());
        mvc.perform(get("/api/public/notices/{ref}",replacement.path("reference").asText())).andExpect(status().isNotFound());
    }

    @Test
    @Transactional
    void enforcesPublicationForStatutoryStageAndDeclarationGateIndependentlyOfDeposit() throws Exception {
        stage(3,4);
        var preliminary=create(3,"PRELIMINARY_ACQUISITION_NOTIFICATION");
        long id=preliminary.path("id").asLong();
        mvc.perform(get("/api/applications/3/workflow")).andExpect(status().isOk())
                .andExpect(content().string(containsString("Complete the eligible simulated publication of Preliminary")));
        action(id,"submit-review",1,0,null).andExpect(status().isOk());
        action(id,"approve",1,1,null).andExpect(status().isOk());
        publish(id,1,2,List.of("DHARA_PUBLIC_PORTAL"),Map.of()).andExpect(status().isBadRequest());
        publish(id,1,2,requiredChannels(),Map.of()).andExpect(status().isOk());
        mvc.perform(get("/api/notices/{id}/publications",id)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].remaining_days").value(30))
                .andExpect(jsonPath("$.data[0].deadline_status").value("OPEN"));
        mvc.perform(json(post("/api/applications/3/advance"),Map.of("version",0)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.currentStage.code").value("objections_hearing"));

        stage(4,6);
        jdbc.update("UPDATE dhara.application_deposits SET status='PENDING',required_amount=100,deposited_amount=0 WHERE application_id=4");
        mvc.perform(json(post("/api/applications/4/gates/s19_2/satisfy"),Map.of("version",0,"demoVerified",true)))
                .andExpect(status().isConflict()).andExpect(content().string(containsString("deposit")));
        mvc.perform(json(post("/api/applications/4/deposit"),Map.of("version",0,"amount",100,"referenceNumber","NOTICE-GATE-TEST")))
                .andExpect(status().isOk());
        var clearance=Map.of("version",1,"demoVerified",true);
        mvc.perform(json(post("/api/applications/4/gates/s19_2/satisfy"),clearance)).andExpect(status().isConflict())
                .andExpect(content().string(containsString("Acquisition Declaration")));
        for (String code : List.of("ACQUISITION_DECLARATION","RR_SCHEME_SUMMARY")) {
            long declared=create(4,code).path("id").asLong();
            action(declared,"submit-review",1,0,null).andExpect(status().isOk());
            action(declared,"approve",1,1,null).andExpect(status().isOk());
            publish(declared,1,2,requiredChannels(),Map.of()).andExpect(status().isOk());
        }
        mvc.perform(json(post("/api/applications/4/gates/s19_2/satisfy"),clearance)).andExpect(status().isOk());
    }

    @Test
    void doesNotPublishIfPdfStorageFails() throws Exception {
        long id=create(2,"GENERAL_PUBLIC_NOTICE").path("id").asLong();
        action(id,"submit-review",1,0,null).andExpect(status().isOk());
        action(id,"approve",1,1,null).andExpect(status().isOk());
        var attempted=new java.util.concurrent.atomic.AtomicReference<String>();
        doAnswer(invocation -> {
            attempted.set(invocation.getArgument(0));
            invocation.callRealMethod();
            throw new com.dhara.common.exception.DependencyUnavailableException("Test storage unavailable.",null);
        }).when(storage).store(anyString(),any());
        publish(id,1,2,List.of("DHARA_PUBLIC_PORTAL"),Map.of()).andExpect(status().isServiceUnavailable());
        mvc.perform(get("/api/notices/{id}",id)).andExpect(jsonPath("$.data.status").value("APPROVED"));
        mvc.perform(get("/api/notices/{id}/publications",id)).andExpect(jsonPath("$.data.length()").value(0));
    }

    private void stage(long app,int current) {
        jdbc.update("""
                UPDATE dhara.workflow_stage_records SET status='COMPLETED',completed_at=now(),completed_by=7
                WHERE workflow_instance_id=(SELECT id FROM dhara.workflow_instances WHERE application_id=?) AND status='ACTIVE'
                """,app);
        jdbc.update("""
                UPDATE dhara.workflow_stage_records SET status='ACTIVE',started_at=now()
                WHERE workflow_instance_id=(SELECT id FROM dhara.workflow_instances WHERE application_id=?) AND stage_id=?
                """,app,current);
        jdbc.update("UPDATE dhara.workflow_instances SET current_stage_id=?,version=0 WHERE application_id=?",current,app);
    }

    private List<String> requiredChannels() { return List.of("DEMO_GAZETTE","DHARA_PUBLIC_PORTAL","DEMO_NEWSPAPER_RECORD"); }
    private JsonNode create(long app,String type) throws Exception {
        return data(mvc.perform(json(post("/api/applications/{app}/notices/generate",app),Map.of("typeCode",type)))
                .andExpect(status().isCreated()));
    }
    private ResultActions action(long id,String action,int version,long revision,String remarks) throws Exception {
        var values=new java.util.HashMap<String,Object>(Map.of("expectedVersion",version,"revision",revision));
        if (remarks!=null) values.put("remarks",remarks);
        return mvc.perform(json(post("/api/notices/{id}/{action}",id,action),values));
    }
    private ResultActions revise(long id,int version,long revision,String title) throws Exception {
        return mvc.perform(json(put("/api/notices/{id}",id),Map.of("expectedVersion",version,"revision",revision,
                "title",title,"content","Fictional revised content.","remarks","Demonstration correction.")));
    }
    private ResultActions publish(long id,int version,long revision,List<String> channels,Map<String,Object> extras) throws Exception {
        var body=new java.util.HashMap<String,Object>(Map.of("expectedVersion",version,"revision",revision,"channels",channels));
        body.putAll(extras);
        return mvc.perform(json(post("/api/notices/{id}/publish",id),body));
    }
    private MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request,Map<String,?> body) throws Exception {
        return request.header(HEADER,7).contentType("application/json").content(mapper.writeValueAsString(body));
    }
    private JsonNode data(ResultActions action) throws Exception {
        return mapper.readTree(action.andReturn().getResponse().getContentAsString()).path("data");
    }
}
