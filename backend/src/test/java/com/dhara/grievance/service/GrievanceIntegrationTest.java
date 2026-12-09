package com.dhara.grievance.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.*;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.*;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"dhara.notices.provision-demo=false","dhara.financial.provision-demo=false","dhara.field.provision-demo=false"})
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@EnabledIfEnvironmentVariable(named="DHARA_RUN_DB_TESTS",matches="true")
class GrievanceIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrievanceService service;
    @Autowired GrievanceDeadlineService dates;

    private static final Path ROOT=root();

    @DynamicPropertySource static void props(DynamicPropertyRegistry registry) {
        registry.add("dhara.documents.storage-path",ROOT::toString);
    }

    private static Path root() {
        try { return Files.createTempDirectory("dhara-grievance-test-"); }
        catch (java.io.IOException failure) { throw new IllegalStateException(failure); }
    }

    @Test
    void seedIsIdempotentAndCitizenOfficerAndPublicProjectionsStayDistinct() throws Exception {
        service.provision();
        service.provision();
        mvc.perform(get("/api/applications/1/grievances/summary")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(10)).andExpect(jsonPath("$.data.pending_hearings").value(1))
                .andExpect(jsonPath("$.data.overdue").value(2));
        long citizen=citizen("Meera Solanki");
        var result=data(mvc.perform(get("/api/grievances/my").header("X-Demo-User-Id",citizen)
                .param("search","Incorrect measurement").param("size","1")).andExpect(status().isOk()));
        assertThat(result.path("total").asInt()).isEqualTo(1);
        var row=result.path("items").get(0);
        String ref=row.path("reference").asText();
        long officer=row.path("assigned_officer_id").asLong();
        var officerQueue=data(mvc.perform(get("/api/grievances/assigned-to-me").header("X-Demo-User-Id",officer)
                .param("search",ref)).andExpect(status().isOk()));
        assertThat(officerQueue.path("total").asInt()).isEqualTo(1);
        var evidence=data(mvc.perform(get("/api/grievances/{ref}/documents",ref)).andExpect(status().isOk())).get(0);
        mvc.perform(get("/api/grievances/{ref}/documents/{id}/preview",ref,evidence.path("id").asLong()))
                .andExpect(status().isOk()).andExpect(content().contentType("application/pdf"));
        assertThat(row.path("land_owner_id").asLong()).isPositive();
        var publicRecord=data(mvc.perform(get("/api/public/grievances/track/{ref}",ref)).andExpect(status().isOk()));
        var fields=new ArrayList<String>();
        publicRecord.fieldNames().forEachRemaining(fields::add);
        assertThat(fields).containsExactlyInAnyOrder("reference","status","submitted_at","updated_at");
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
                .andExpect(content().string(containsString("/api/grievance-hearings/{id}/complete")));
    }

    @Test
    @Transactional
    void registersValidGeneralGrievancesAndValidatesCaseCategoryParcelAndMissingFormalNotice() throws Exception {
        long actor=citizen("Meera Solanki");
        var payload=entry(1,"GENERAL_GRIEVANCE");
        long parcel=jdbc.queryForObject("SELECT min(parcel_id) FROM dhara.application_land_parcels WHERE application_id=1",Long.class);
        payload.put("parcelId",parcel);
        var first=register(actor,payload);
        var next=register(actor,payload);
        assertThat(first.path("reference").asText()).startsWith("DHARA-GRV-").isNotEqualTo(next.path("reference").asText());
        assertThat(first.path("parcel_id").asLong()).isEqualTo(parcel);
        payload.put("applicationReference","2");
        mvc.perform(json(post("/api/grievances"),actor,payload)).andExpect(status().isBadRequest());
        payload.remove("parcelId");
        payload.put("categoryCode","UNSUPPORTED");
        mvc.perform(json(post("/api/grievances"),actor,payload)).andExpect(status().isBadRequest());
        mvc.perform(json(post("/api/grievances"),actor,entry(2,"ACQUISITION_OBJECTION"))).andExpect(status().isBadRequest());
        mvc.perform(json(post("/api/grievances"),actor,Map.of("title","Missing fields"))).andExpect(status().isBadRequest());
        mvc.perform(json(post("/api/grievances"),7,entry(2,"GENERAL_GRIEVANCE"))).andExpect(status().isBadRequest());
    }

    @Test
    @Transactional
    void recordsClarificationEvidenceHearingsResolutionAndReopeningWithVersionChecks() throws Exception {
        long citizen=citizen("Meera Solanki");
        var grievance=register(citizen,entry(2,"GENERAL_GRIEVANCE"));
        String ref=grievance.path("reference").asText();
        long officer=grievance.path("assigned_officer_id").asLong();
        // Jurisdiction may leave a secondary case unassigned until an officer is selected.
        if (officer==0) {
            officer=2;
            grievance=change(ref,officer,"assign",0,Map.of("officerId",officer,"remarks","Synthetic assignment."));
        }
        long current=grievance.path("version").asLong();
        action(ref,officer,"resolve",current,decision("ACCEPTED")).andExpect(status().isConflict());
        grievance=change(ref,officer,"acknowledge",current,Map.of("remarks","Receipt recorded."));
        action(ref,officer,"start-review",current,Map.of()).andExpect(status().isConflict());
        grievance=change(ref,officer,"start-review",ver(grievance),Map.of());
        grievance=change(ref,officer,"responses",ver(grievance),Map.of("text","Internal synthetic note","internal",true));
        grievance=change(ref,officer,"request-information",ver(grievance),Map.of("remarks","Please identify the crossing."));
        grievance=change(ref,citizen,"responses",ver(grievance),Map.of("text","The fictional north crossing.","internal",false));
        mvc.perform(get("/api/grievances/{ref}/responses",ref).header("X-Demo-User-Id",citizen))
                .andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.not(containsString("Internal synthetic note"))));
        mvc.perform(get("/api/grievances/{ref}/responses",ref).header("X-Demo-User-Id",officer))
                .andExpect(status().isOk()).andExpect(content().string(containsString("Internal synthetic note")));

        byte[] sample;
        try (var in=new ClassPathResource("demo-documents/cadastral_map.pdf").getInputStream()) { sample=in.readAllBytes(); }
        var file=new MockMultipartFile("file","fictional-evidence.pdf","application/pdf",sample);
        grievance=data(mvc.perform(multipart("/api/grievances/{ref}/documents",ref).file(file)
                .param("version",Long.toString(ver(grievance))).header("X-Demo-User-Id",citizen)).andExpect(status().isOk()));
        var evidence=data(mvc.perform(get("/api/grievances/{ref}/documents",ref)).andExpect(status().isOk())).get(0);
        mvc.perform(get("/api/grievances/{ref}/documents/{id}/download",ref,evidence.path("id").asLong()))
                .andExpect(status().isOk()).andExpect(content().bytes(sample));

        action(ref,officer,"hearings",ver(grievance),hearing(dates.today().minusDays(1))).andExpect(status().isBadRequest());
        grievance=change(ref,officer,"hearings",ver(grievance),hearing(dates.today()));
        long first=hearingId(ref);
        grievance=data(mvc.perform(json(post("/api/grievance-hearings/{id}/reschedule",first),officer,
                withVersion(ver(grievance),hearing(dates.today())))).andExpect(status().isOk()));
        long rescheduled=hearingId(ref);
        assertThat(rescheduled).isNotEqualTo(first);
        grievance=data(mvc.perform(json(post("/api/grievance-hearings/{id}/cancel",rescheduled),officer,
                withVersion(ver(grievance),Map.of("remarks","Room unavailable.")))).andExpect(status().isOk()));
        grievance=change(ref,officer,"hearings",ver(grievance),hearing(dates.today()));
        long completed=hearingId(ref);
        grievance=complete(completed,officer,ver(grievance));
        mvc.perform(json(post("/api/grievance-hearings/{id}/complete",completed),officer,
                withVersion(ver(grievance),Map.of("outcome","Duplicate","remarks","Duplicate")))).andExpect(status().isConflict());
        grievance=change(ref,officer,"resolve",ver(grievance),decision("ACCEPTED"));
        action(ref,citizen,"reopen",ver(grievance),Map.of()).andExpect(status().isBadRequest());
        grievance=change(ref,citizen,"reopen",ver(grievance),Map.of("remarks","New fictional evidence."));
        grievance=change(ref,officer,"start-review",ver(grievance),Map.of());
        grievance=change(ref,officer,"reject",ver(grievance),decision("REJECTED"));
        assertThat(grievance.path("status").asText()).isEqualTo("REJECTED");
        mvc.perform(get("/api/grievances/{ref}",ref)).andExpect(jsonPath("$.data.resolutions.length()").value(2));
        mvc.perform(get("/api/grievances/{ref}/hearings",ref)).andExpect(jsonPath("$.data.length()").value(3));
    }

    @Test
    @Transactional
    void lateFormalObjectionKeepsNoticeVersionAndBlocksOnlyItsApplicableWorkflow() throws Exception {
        long citizen=citizen("Harish Parmar");
        stage(3,4);
        var notice=data(mvc.perform(json(post("/api/applications/3/notices/generate"),3,
                Map.of("typeCode","PRELIMINARY_ACQUISITION_NOTIFICATION"))).andExpect(status().isCreated()));
        long noticeId=notice.path("id").asLong();
        for (String action:List.of("submit-review","approve")) {
            int revision=action.equals("submit-review")?0:1;
            mvc.perform(json(post("/api/notices/{id}/{action}",noticeId,action),3,Map.of("expectedVersion",1,"revision",revision)))
                    .andExpect(status().isOk());
        }
        mvc.perform(json(post("/api/notices/{id}/publish",noticeId),3,Map.of("expectedVersion",1,"revision",2,
                "channels",List.of("DEMO_GAZETTE","DHARA_PUBLIC_PORTAL","DEMO_NEWSPAPER_RECORD")))).andExpect(status().isOk());
        stage(3,5);
        assertThat(data(mvc.perform(get("/api/applications/3/workflow")).andExpect(status().isOk()))
                .path("pendingPrerequisites").toString()).contains("submission period");
        jdbc.update("UPDATE dhara.notice_publications SET publication_date=current_date-40,effective_date=current_date-39,objection_deadline=current_date-1 WHERE notice_id=?",noticeId);
        var general=register(citizen,entry(3,"GENERAL_GRIEVANCE"));
        assertThat(general.path("late_objection").asBoolean()).isFalse();
        var payload=entry(3,"ACQUISITION_OBJECTION");
        payload.put("noticeId",noticeId);
        var item=register(citizen,payload);
        String ref=item.path("reference").asText();
        assertThat(item.path("late_objection").asBoolean()).isTrue();
        assertThat(item.path("notice_version").asInt()).isEqualTo(1);
        var prereqs=data(mvc.perform(get("/api/applications/3/workflow")).andExpect(status().isOk())).path("pendingPrerequisites").toString();
        assertThat(prereqs).contains(ref).doesNotContain(general.path("reference").asText());
        long officer=item.path("assigned_officer_id").asLong();
        if (officer==0) {
            officer=2;
            item=change(ref,officer,"assign",ver(item),Map.of("officerId",officer,"remarks","Objections team fixture."));
        }
        item=change(ref,officer,"acknowledge",ver(item),Map.of());
        item=change(ref,officer,"start-review",ver(item),Map.of());
        action(ref,officer,"resolve",ver(item),decision("ACCEPTED")).andExpect(status().isConflict());
        item=change(ref,officer,"hearings",ver(item),hearing(dates.today()));
        item=complete(hearingId(ref),officer,ver(item));
        item=change(ref,officer,"resolve",ver(item),decision("ACCEPTED"));
        assertThat(data(mvc.perform(get("/api/applications/3/workflow")).andExpect(status().isOk()))
                .path("pendingPrerequisites").toString()).doesNotContain(ref).contains("Objection Hearing Report");
    }

    @Test
    @Transactional
    void overdueEscalationMovesQueueAndCannotRepeatForSameOfficer() throws Exception {
        var item=register(citizen("Savitri Pawar"),entry(2,"GENERAL_GRIEVANCE"));
        String ref=item.path("reference").asText();
        jdbc.update("UPDATE dhara.grievances SET response_due_at=now()-interval '1 day',assigned_officer_id=2 WHERE reference=?",ref);
        mvc.perform(get("/api/grievances/overdue").param("search",ref)).andExpect(jsonPath("$.data.total").value(1));
        item=change(ref,2,"escalate",0,Map.of("officerId",3,"remarks","Review past due."));
        mvc.perform(get("/api/grievances/assigned-to-me").header("X-Demo-User-Id",2).param("search",ref))
                .andExpect(jsonPath("$.data.total").value(0));
        mvc.perform(get("/api/grievances/assigned-to-me").header("X-Demo-User-Id",3).param("search",ref))
                .andExpect(jsonPath("$.data.total").value(1));
        item=change(ref,3,"reassign",ver(item),Map.of("officerId",2,"remarks","Return for local follow-up."));
        action(ref,2,"escalate",ver(item),Map.of("officerId",3,"remarks","Duplicate escalation")).andExpect(status().isConflict());
        mvc.perform(get("/api/grievances/{ref}/escalations",ref)).andExpect(jsonPath("$.data.length()").value(1));
    }

    @Test
    void concurrentVersionedAcknowledgementsProduceOneHistoryEntry() throws Exception {
        var item=register(citizen("Meera Solanki"),entry(2,"GENERAL_GRIEVANCE"));
        String ref=item.path("reference").asText();
        try(var pool=Executors.newFixedThreadPool(2)) {
            var jobs=pool.invokeAll(List.of(
                    () -> action(ref,2,"acknowledge",0,Map.of()).andReturn().getResponse().getStatus(),
                    () -> action(ref,2,"acknowledge",0,Map.of()).andReturn().getResponse().getStatus()));
            assertThat(List.of(jobs.get(0).get(),jobs.get(1).get())).containsExactlyInAnyOrder(200,409);
        }
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM dhara.grievance_activity_logs l JOIN dhara.grievances g ON g.id=l.grievance_id
                WHERE g.reference=? AND l.action='ACKNOWLEDGED'
                """,Long.class,ref)).isEqualTo(1L);
    }

    private void stage(long app,int next) {
        jdbc.update("""
                UPDATE dhara.workflow_stage_records SET status='COMPLETED',completed_at=now(),completed_by=7
                WHERE workflow_instance_id=(SELECT id FROM dhara.workflow_instances WHERE application_id=?) AND status='ACTIVE'
                """,app);
        jdbc.update("""
                UPDATE dhara.workflow_stage_records SET status='ACTIVE',started_at=now()
                WHERE workflow_instance_id=(SELECT id FROM dhara.workflow_instances WHERE application_id=?) AND stage_id=?
                """,app,next);
        jdbc.update("UPDATE dhara.workflow_instances SET current_stage_id=? WHERE application_id=?",next,app);
    }

    private long citizen(String name) { return jdbc.queryForObject("SELECT id FROM dhara.users WHERE full_name=?",Long.class,name); }
    private long ver(JsonNode data) { return data.path("version").asLong(); }
    private long hearingId(String ref) throws Exception {
        return data(mvc.perform(get("/api/grievances/{ref}/hearings",ref)).andExpect(status().isOk())).get(0).path("id").asLong();
    }
    private Map<String,Object> entry(long app,String kind) {
        return new HashMap<>(Map.of("applicationReference",Long.toString(app),"categoryCode","LAND_MEASUREMENT_DISPUTE",
                "type",kind,"title","Fictional measurement concern","description","Review the synthetic measurement.",
                "requestedResolution","Provide a fictional response."));
    }
    private Map<String,Object> hearing(LocalDate date) {
        return Map.of("date",date.toString(),"time","10:30","location","Fictional review room","purpose","Measure fictional crossing.","remarks","Synthetic hearing.");
    }
    private Map<String,Object> decision(String outcome) {
        return Map.of("outcome",outcome,"findings","The fictional records were reviewed.","decision","A reasoned demonstration decision.");
    }
    private Map<String,Object> withVersion(long version,Map<String,Object> data) {
        var copy=new HashMap<>(data);
        copy.put("version",version);
        return copy;
    }
    private JsonNode complete(long id,long officer,long version) throws Exception {
        return data(mvc.perform(json(post("/api/grievance-hearings/{id}/complete",id),officer,
                withVersion(version,Map.of("outcome","Fictional findings were recorded.","remarks","Review concluded."))))
                .andExpect(status().isOk()));
    }
    private ResultActions action(String ref,long actor,String action,long version,Map<String,Object> payload) throws Exception {
        return mvc.perform(json(post("/api/grievances/{ref}/{action}",ref,action),actor,withVersion(version,payload)));
    }
    private JsonNode change(String ref,long actor,String action,long version,Map<String,Object> payload) throws Exception {
        return data(action(ref,actor,action,version,payload).andExpect(status().isOk()));
    }
    private JsonNode register(long actor,Map<String,Object> payload) throws Exception {
        return data(mvc.perform(json(post("/api/grievances"),actor,payload)).andExpect(status().isCreated()));
    }
    private MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request,long actor,Map<String,?> body) throws Exception {
        return request.header("X-Demo-User-Id",actor).contentType("application/json").content(mapper.writeValueAsString(body));
    }
    private JsonNode data(ResultActions operations) throws Exception {
        return mapper.readTree(operations.andReturn().getResponse().getContentAsString()).path("data");
    }
}
