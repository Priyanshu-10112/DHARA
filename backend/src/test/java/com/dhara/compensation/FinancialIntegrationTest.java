package com.dhara.compensation;

import com.dhara.compensation.service.DemoFinancialInitializer;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.Executors;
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
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"dhara.notices.provision-demo=false","dhara.grievances.provision-demo=false","dhara.field.provision-demo=false"})
@ActiveProfiles("dev")
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named="DHARA_RUN_DB_TESTS",matches="true")
class FinancialIntegrationTest {
    private static final String VAL="DHARA-MP-DEMO-2026-900001",AWARD="DHARA-MP-DEMO-2026-900002",
            PAY="DHARA-MP-DEMO-2026-900003",RR="DHARA-MP-DEMO-2026-900004";
    private static final String DISCLAIMER="DHARA DEMONSTRATION DOCUMENT — NOT AN OFFICIAL GOVERNMENT OR FINANCIAL RECORD";
    private static final Path STORAGE=storage();
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired DemoFinancialInitializer initializer;

    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        registry.add("dhara.documents.storage-path",STORAGE::toString);
    }

    private static Path storage() {
        try { return Files.createTempDirectory("dhara-financial-test-"); }
        catch (java.io.IOException failure) { throw new IllegalStateException(failure); }
    }

    @Test
    void seedsPrimaryDraftAndSecondaryScenariosWithoutDuplicates() throws Exception {
        initializer.run(null);
        initializer.run(null);
        var valuations=fetch("/api/applications/1/valuations");
        assertThat(valuations.size()).isEqualTo(48);
        assertThat(valuations.findValuesAsText("acquisition_type")).contains("FULL","PARTIAL");
        var award=firstAward("1");
        assertThat(award.path("status").asText()).isEqualTo("DRAFT");
        long id=id(award);
        var items=fetch("/api/awards/"+id).path("items");
        var allocations=fetch("/api/awards/"+id+"/beneficiaries");
        BigDecimal total=BigDecimal.ZERO;
        for (var beneficiary:allocations) total=total.add(money(beneficiary,"allocated"));
        assertThat(total).isEqualByComparingTo(money(award,"total"));
        assertThat(items.get(0).path("calculation_snapshot").asText()).contains("valuation","rule","assets").doesNotContain("\"ownership\"");
        assertThat(allocations.findValues("ownership_share").stream().anyMatch(value -> value.decimalValue().compareTo(new BigDecimal("60"))==0)).isTrue();
        assertThat(fetch("/api/applications/1/rehabilitation/summary").path("families").asInt()).isEqualTo(72);
        assertThat(fetch("/api/applications/1/compensation/payments").size()).isZero();
        assertThat(firstAward(AWARD).path("status").asText()).isEqualTo("PENDING_REVIEW");
        assertThat(firstAward(PAY).path("status").asText()).isEqualTo("PARTIALLY_DISBURSED");
        assertThat(firstAward(RR).path("status").asText()).isEqualTo("FULLY_DISBURSED");
        byte[] pdf=mvc.perform(get("/api/awards/{id}/download",id)).andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition",containsString("attachment"))).andReturn().getResponse().getContentAsByteArray();
        try(var doc=Loader.loadPDF(pdf)) {
            assertThat(new PDFTextStripper().getText(doc)).contains(DISCLAIMER,"Indore Western Bypass Expansion","Total compensation");
        }
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/api/compensation/beneficiaries/{id}/payments'].post.parameters[?(@.name=='X-Demo-User-Id')]").exists());
    }

    @Test
    @Transactional
    void reviewsValuationAndPreservesCorrectedVersionsAndAssetInputs() throws Exception {
        var row=fetch("/api/applications/"+VAL+"/valuations").get(0);
        long id=id(row);
        assertThat(fetch("/api/valuations/"+id+"/assets").isEmpty()).isFalse();
        var extra=Map.of("version",version(row),"assetType","TREES","description","Fictional orchard expansion",
                "quantity","2.25","unit","trees","unitValue","10.21");
        var updated=changed("/api/valuations/"+id+"/assets",11,extra);
        assertThat(fetch("/api/valuations/"+id+"/assets").get(1).path("total").decimalValue()).isEqualByComparingTo("22.97");
        var verified=changed("/api/valuations/"+id+"/verify",11,Map.of("version",version(updated)));
        assertThat(verified.path("status").asText()).isEqualTo("VERIFIED");
        mvc.perform(get("/api/applications/{case}/workflow",VAL)).andExpect(content().string(containsString("2 current parcel valuations")));
        postTo("/api/valuations/"+id+"/reject",11,Map.of("version",version(verified),"remarks","Stale review"))
                .andExpect(status().isConflict());
        change("/api/applications/"+VAL+"/valuations/calculate",11,Map.of("replaceValuationId",id,"version",version(verified),
                "ruleId",2,"remarks","Alternate demonstration rate."));
        var historical=fetch("/api/valuations/"+id);
        assertThat(historical.path("active").asBoolean()).isFalse();
        assertThat(historical.path("rule_id").asLong()).isEqualTo(1);
        var current=fetch("/api/applications/"+VAL+"/valuations");
        assertThat(current.findValues("supersedes_id").stream().anyMatch(node -> node.asLong()==id)).isTrue();
    }

    @Test
    @Transactional
    void approvesOrRejectsDraftsAndPreservesPdfAndPriorPaymentsOnFormalRevision() throws Exception {
        var original=firstAward(PAY);
        var before=fetch("/api/applications/"+PAY+"/compensation/summary");
        var replacement=changed("/api/awards/"+id(original)+"/revise",3,Map.of("version",version(original),"remarks","Synthetic formal revision."));
        long id=id(replacement);
        var submitted=changed("/api/awards/"+id+"/submit-review",3,Map.of("version",0));
        var approved=changed("/api/awards/"+id+"/approve",3,Map.of("version",version(submitted)));
        assertThat(approved.path("status").asText()).isEqualTo("APPROVED");
        assertThat(fetch("/api/awards/"+id(original)).path("award").path("status").asText()).isEqualTo("SUPERSEDED");
        var after=fetch("/api/applications/"+PAY+"/compensation/summary");
        assertThat(money(after,"paid")).isEqualByComparingTo(money(before,"paid"));
        assertThat(money(after,"outstanding")).isEqualByComparingTo(money(before,"outstanding"));
        mvc.perform(get("/api/awards/{id}/download",id(original)).param("revision","2")).andExpect(status().isOk());
        postTo("/api/awards/"+id+"/approve",3,Map.of("version",version(approved))).andExpect(status().isConflict());
        var forRejection=firstAward(AWARD);
        postTo("/api/awards/"+id(forRejection)+"/reject",3,Map.of("version",version(forRejection))).andExpect(status().isBadRequest());
        var rejected=changed("/api/awards/"+id(forRejection)+"/reject",3,Map.of("version",version(forRejection),"remarks","Check synthetic pricing."));
        assertThat(rejected.path("status").asText()).isEqualTo("REJECTED");
        var draft=changed("/api/awards/"+id(rejected)+"/revise",3,Map.of("version",version(rejected),"remarks","Open corrected review."));
        assertThat(draft.path("status").asText()).isEqualTo("DRAFT");
    }

    @Test
    @Transactional
    void holdsAllocationAndEnforcesIdempotencyFailureRetryPartialSettlementAndFunds() throws Exception {
        var row=fetch("/api/awards/"+id(firstAward(PAY))+"/beneficiaries").get(0);
        long id=id(row);
        String base="/api/compensation/beneficiaries/"+id;
        var hold=changed(base+"/hold",3,Map.of("version",version(row),"remarks","Review this synthetic allocation."));
        postTo(base+"/payments",12,payment("blocked-hold","100.01")).andExpect(status().isConflict());
        changed(base+"/release-hold",3,Map.of("version",version(hold),"remarks","Reviewed and released."));
        var before=fetch(base);
        var pending=changed(base+"/payments",12,payment("test-idempotent","100.01"));
        assertThat(id(changed(base+"/payments",12,payment("test-idempotent","100.01")))).isEqualTo(id(pending));
        postTo(base+"/payments",12,payment("test-idempotent","100.02")).andExpect(status().isConflict());
        postTo(base+"/payments",12,payment("test-unfunded","999999999.00")).andExpect(status().isConflict());
        var failed=changed("/api/compensation/payments/"+id(pending)+"/process",12,
                Map.of("version",0,"result","FAILED","reason","Simulated refusal."));
        assertThat(money(fetch(base),"outstanding")).isEqualByComparingTo(money(before,"outstanding"));
        var retry=changed("/api/compensation/payments/"+id(failed)+"/retry",12,Map.of("version",1,"idempotencyKey","test-retry"));
        var successful=changed("/api/compensation/payments/"+id(retry)+"/process",12,Map.of("version",0,"result","SUCCESS"));
        assertThat(money(fetch(base),"outstanding")).isEqualByComparingTo(money(before,"outstanding").subtract(new BigDecimal("100.01")));
        postTo("/api/compensation/payments/"+id(retry)+"/process",12,Map.of("version",version(successful),"result","SUCCESS"))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/compensation/payments/{id}/receipt",id(successful))).andExpect(status().isOk())
                .andExpect(content().contentType("application/pdf"));
        long app=app(PAY);
        jdbc.update("UPDATE dhara.application_deposits SET deposited_amount=0,status='PENDING' WHERE application_id=?",app);
        postTo(base+"/payments",12,payment("insufficient-deposit","0.01")).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message",containsString("Insufficient eligible")));
    }

    @Test
    @Transactional
    void assessesFamiliesAndPreventsDuplicateOrExcessBenefitDeliveries() throws Exception {
        var family=changed("/api/applications/"+RR+"/affected-families",10,Map.of("contact","Fictional household","familySize",4,
                "displacement","TENANT","livelihoodImpact","Synthetic transport support."));
        long familyId=id(family);
        changed("/api/affected-families/"+familyId+"/assess",10,Map.of("version",0,"eligibility","ELIGIBLE","remarks","Fictional review."));
        var entitlement=changed("/api/affected-families/"+familyId+"/entitlements",10,Map.of("schemeCode","TRANSPORTATION_ASSISTANCE","quantity","3"));
        String key="/api/rehabilitation/entitlements/"+id(entitlement);
        changed(key+"/approve",10,Map.of("version",0));
        var payload=Map.of("version",1,"idempotencyKey","delivery-test","quantity","1");
        var partial=changed(key+"/deliveries",10,payload);
        assertThat(partial.path("status").asText()).isEqualTo("PARTIALLY_DELIVERED");
        changed(key+"/deliveries",10,payload);
        assertThat(fetch(key+"/deliveries").size()).isEqualTo(1);
        postTo(key+"/deliveries",10,Map.of("version",2,"idempotencyKey","excess","quantity","3")).andExpect(status().isConflict());
        var completed=changed(key+"/deliveries",10,Map.of("version",2,"idempotencyKey","complete","quantity","2"));
        assertThat(completed.path("status").asText()).isEqualTo("DELIVERED");
        var other=changed("/api/affected-families/"+familyId+"/entitlements",10,Map.of("schemeCode","LIVELIHOOD_ASSISTANCE"));
        changed("/api/rehabilitation/entitlements/"+id(other)+"/reject",10,Map.of("version",0,"remarks","Fictional benefit rejected."));
        mvc.perform(get("/api/rehabilitation/entitlements/{id}/statement",id(entitlement))).andExpect(status().isOk());
    }

    @Test
    void concurrentPaymentInitiationsWithTheSameKeyReserveOnlyOnce() throws Exception {
        var allocations=fetch("/api/awards/"+id(firstAward(PAY))+"/beneficiaries");
        long id=allocations.get(1).path("id").asLong();
        String path="/api/compensation/beneficiaries/"+id+"/payments";
        try(var pool=Executors.newFixedThreadPool(2)) {
            var jobs=pool.invokeAll(List.of(() -> id(changed(path,12,payment("parallel-repeat","125.15"))),
                    () -> id(changed(path,12,payment("parallel-repeat","125.15")))));
            assertThat(jobs.get(0).get()).isEqualTo(jobs.get(1).get());
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM dhara.compensation_payments WHERE beneficiary_id=? AND idempotency_key='parallel-repeat'",
                Long.class,id)).isEqualTo(1L);
        var stored=fetch(path).get(0);
        changed("/api/compensation/payments/"+id(stored)+"/process",12,Map.of("version",0,"result","CANCELLED"));
    }

    @Test
    @Transactional
    void keepsGrievanceHoldsScopedAndPublishesFinancialWorkflowPrerequisites() throws Exception {
        var item=fetch("/api/awards/"+id(firstAward(PAY))+"/beneficiaries").get(0);
        long grievance=data(postTo("/api/grievances",13,Map.of("applicationReference",PAY,"categoryCode","COMPENSATION_DISPUTE",
                "type","GENERAL_GRIEVANCE","title","Synthetic allocation question","description","Review the fictional allocation.",
                "requestedResolution","Provide a written explanation.")).andExpect(status().isCreated())).path("id").asLong();
        assertThat(fetch("/api/applications/"+PAY+"/compensation/grievances").size()).isEqualTo(1);
        var held=changed("/api/compensation/beneficiaries/"+id(item)+"/hold",3,Map.of("version",version(item),"grievanceId",grievance,
                "remarks","Hold the matching fictional allocation."));
        assertThat(held.path("hold_grievance_id").asLong()).isEqualTo(grievance);
        mvc.perform(get("/api/applications/{case}/workflow",PAY)).andExpect(content().string(containsString("complete the required simulated compensation")));
        assertThat(fetch("/api/applications/1/workflow").path("pendingPrerequisites").toString()).doesNotContain("compensation disbursements");
    }

    private Map<String,Object> payment(String key,String amount) { return Map.of("idempotencyKey",key,"amount",amount,"method","DEMO_TREASURY_TRANSFER"); }
    private JsonNode firstAward(String app) throws Exception { return fetch("/api/applications/"+app+"/awards").get(0); }
    private long app(String reference) { return jdbc.queryForObject("SELECT id FROM dhara.applications WHERE case_number=?",Long.class,reference); }
    private long id(JsonNode node) { return node.path("id").asLong(); }
    private long version(JsonNode node) { return node.path("version").asLong(); }
    private BigDecimal money(JsonNode node,String key) { return node.path(key).decimalValue(); }
    private JsonNode fetch(String path) throws Exception { return data(mvc.perform(get(path)).andExpect(status().isOk())); }
    private JsonNode changed(String path,long actor,Map<String,?> body) throws Exception { return data(change(path,actor,body)); }
    private ResultActions change(String path,long actor,Map<String,?> body) throws Exception { return postTo(path,actor,body).andExpect(status().isOk()); }
    private ResultActions postTo(String path,long actor,Map<String,?> body) throws Exception {
        MockHttpServletRequestBuilder req=post(path).header("X-Demo-User-Id",actor).contentType("application/json").content(mapper.writeValueAsString(body));
        return mvc.perform(req);
    }
    private JsonNode data(ResultActions action) throws Exception {
        return mapper.readTree(action.andReturn().getResponse().getContentAsString()).path("data");
    }
}
