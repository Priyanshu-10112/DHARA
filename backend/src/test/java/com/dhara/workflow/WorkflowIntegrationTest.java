package com.dhara.workflow;

import com.dhara.notice.service.NoticePrerequisites;
import com.dhara.grievance.service.GrievancePrerequisites;
import com.dhara.compensation.service.FinancialPrerequisites;
import com.dhara.field.service.FieldPrerequisites;
import com.dhara.user.repository.UserRepository;
import com.dhara.document.service.DocumentRequirementService;
import com.dhara.gis.validator.GisPrerequisiteValidator;
import com.dhara.workflow.entity.WorkflowHistory;
import com.dhara.workflow.entity.WorkflowTypes.Action;
import com.dhara.workflow.repository.WorkflowHistoryRepository;
import com.dhara.workflow.service.WorkflowInitializationService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "DHARA_RUN_DB_TESTS", matches = "true")
class WorkflowIntegrationTest {
    private static final String ACTOR = "X-Demo-User-Id";
    private static final String PRIMARY = "/api/applications/DHARA-MP-2026-000001";
    private static final List<String> ORDER = List.of("project_initiation", "land_identification", "sia_public_hearing",
            "statutory_notifications", "objections_hearing", "declaration_measurement", "enquiry_valuation",
            "award_compensation", "payment", "rr_implementation", "possession_execution");

    @Autowired MockMvc mvc;
    @MockitoBean NoticePrerequisites noticeRequirements;
    @MockitoBean GrievancePrerequisites grievanceRequirements;
    @MockitoBean FinancialPrerequisites financialRequirements;
    @MockitoBean FieldPrerequisites fieldRequirements;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired WorkflowInitializationService initialization;
    @Autowired UserRepository users;
    @MockitoSpyBean WorkflowHistoryRepository history;
    @MockitoBean DocumentRequirementService documentRequirements;
    @MockitoBean GisPrerequisiteValidator gisRequirements;

    @Test
    void flywayInitializesExistingSubmittedCasesAndKeepsPrimaryAtIntake() throws Exception {
        assertThat(jdbc.queryForList("SELECT version FROM dhara.flyway_schema_history WHERE success", String.class))
                .contains("6", "7", "8");
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM dhara.workflow_instances WHERE application_id BETWEEN 1 AND 6
                """, Integer.class)).isEqualTo(4);
        JsonNode snapshot = snapshot(PRIMARY);
        assertThat(snapshot.path("status").asText()).isEqualTo("ACTIVE");
        assertThat(snapshot.path("version").asLong()).isZero();
        assertThat(snapshot.path("deposit").path("requiredAmount").asLong()).isEqualTo(125000000L);
        assertThat(snapshot.path("deposit").path("status").asText()).isEqualTo("PENDING");
        assertThat(snapshot.path("stages").size()).isEqualTo(11);
        for (int i = 0; i < 11; i++) {
            assertThat(snapshot.path("stages").get(i).path("stage").path("code").asText()).isEqualTo(ORDER.get(i));
            assertThat(snapshot.path("stages").get(i).path("status").asText()).isEqualTo(i == 0 ? "ACTIVE" : "PENDING");
        }
        assertThat(snapshot.path("gates").get(0).path("status").asText()).isEqualTo("NOT_APPLICABLE");
        assertThat(snapshot.path("gates").size()).isEqualTo(3);
        mvc.perform(get(PRIMARY + "/workflow/history")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].actor.id").value(1))
                .andExpect(jsonPath("$.data[0].action").value("WORKFLOW_INITIALIZED"));
        mvc.perform(get("/api/applications/5/workflow")).andExpect(status().isNotFound());
        mvc.perform(get("/api/applications/999999/workflow")).andExpect(status().isNotFound());
        mvc.perform(get("/api/workflow/stages")).andExpect(jsonPath("$.data.length()").value(11));
    }

    @Test
    void assignedQueueIsSeparateFromApplicantOwnership() throws Exception {
        String search = "DHARA-MP-2026-000001";
        mvc.perform(get("/api/applications/assigned-to-me").param("search", search))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/applications/assigned-to-me").header(ACTOR, "7").param("search", search))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].id").value(1));
        mvc.perform(get("/api/applications/my").header(ACTOR, "7").param("search", search))
                .andExpect(jsonPath("$.data.items").isEmpty());
        mvc.perform(get("/api/applications/assigned-to-me").header(ACTOR, "1").param("search", search))
                .andExpect(jsonPath("$.data.items").isEmpty());
        mvc.perform(get("/api/applications/my").header(ACTOR, "1").param("search", search))
                .andExpect(jsonPath("$.data.items[0].id").value(1));
    }

    @Test
    void missingActiveOfficerFallsBackToTheResponsibleRole() throws Exception {
        long id = submit(false);
        mvc.perform(get(path(id) + "/workflow"))
                .andExpect(jsonPath("$.data.stages[1].assignedUser.name").value("Amit Singh"));
        jdbc.update("""
                UPDATE dhara.workflow_stage_records SET assigned_user_id=NULL
                WHERE workflow_instance_id=(SELECT id FROM dhara.workflow_instances WHERE application_id=?)
                AND status='ACTIVE'
                """, id);
        assertThat(queueContains(7, id)).isTrue();
        assertThat(queueContains(2, id)).isFalse();
    }

    @Test
    void newSubmissionInitializesOnceAndDraftsHaveNoWorkflow() throws Exception {
        long draftId = data(mvc.perform(post("/api/applications").header(ACTOR, "1")
                .contentType("application/json").content("{}")).andExpect(status().isCreated())).path("id").asLong();
        mvc.perform(get(path(draftId) + "/workflow")).andExpect(status().isNotFound());
        long id = submit(false);
        initialization.initialize(id, users.getReferenceById(1L), Instant.now());
        assertThat(snapshot(path(id)).path("stages").size()).isEqualTo(11);
        assertThat(snapshot(path(id)).path("deposit").path("requiredAmount").asLong()).isZero();
        mvc.perform(get(path(id) + "/workflow/history")).andExpect(jsonPath("$.data.length()").value(1));
    }

    @Test
    void scheduledAreaGateBlocksOnlyAtItsRequiredStage() throws Exception {
        String url = path(submit(true));
        clear(url, "s41_3", 0, true).andExpect(status().isConflict());
        advance(url).andExpect(status().isOk());
        advance(url).andExpect(status().isOk());
        assertThat(snapshot(url).path("currentStage").path("code").asText()).isEqualTo("sia_public_hearing");
        advance(url).andExpect(status().isConflict()).andExpect(jsonPath("$.message").value(
                org.hamcrest.Matchers.containsString("s.41(3)")));
        clear(url, "s41_3", version(url), false).andExpect(status().isBadRequest());
        clear(url, "s41_3", version(url), true).andExpect(status().isOk());
        clear(url, "s41_3", version(url), true).andExpect(status().isConflict());
        advance(url).andExpect(status().isOk()).andExpect(jsonPath("$.data.currentStage.code").value("statutory_notifications"));
    }

    @Test
    void fullWorkflowEnforcesPartialDepositDeclarationAndPossessionGates() throws Exception {
        long appId = submit(false);
        String url = path(appId);
        configureDeposit(appId);
        String reference = reference();
        long[] assignees = {7, officerId("amit.singh@example.com"), officerId("pooja.joshi@example.com"),
                3, 2, 2, officerId("anil.tiwari@example.com"), 3, officerId("kavita.mehta@example.com"), 6, 7};
        assertThat(queueContains(assignees[0], appId)).isTrue();
        for (int i = 1; i <= 5; i++) {
            handover(url, appId, assignees, i);
        }
        advance(url).andExpect(status().isConflict()).andExpect(jsonPath("$.message")
                .value(org.hamcrest.Matchers.containsString("simulated acquisition-cost deposit")));
        clear(url, "s19_2", version(url), true).andExpect(status().isConflict());
        deposit(url, version(url), "-1", reference).andExpect(status().isBadRequest());
        deposit(url, version(url), "125000000.01", reference).andExpect(status().isBadRequest());
        deposit(url, version(url), "50000000", reference).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.deposit.status").value("PARTIAL"));
        deposit(url, version(url), "50000000", reference.toLowerCase(java.util.Locale.ROOT)).andExpect(status().isConflict());
        advance(url).andExpect(status().isConflict());
        clear(url, "s19_2", version(url), true).andExpect(status().isConflict());
        deposit(url, version(url), "75000000", reference()).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.deposit.status").value("CLEARED"));
        advance(url).andExpect(status().isConflict()).andExpect(jsonPath("$.message")
                .value(org.hamcrest.Matchers.containsString("s.19(2)")));
        clear(url, "s19_2", version(url), true).andExpect(status().isOk());
        for (int i = 6; i <= 10; i++) {
            handover(url, appId, assignees, i);
        }
        advance(url).andExpect(status().isConflict()).andExpect(jsonPath("$.message")
                .value(org.hamcrest.Matchers.containsString("s.38")));
        clear(url, "s38", version(url), true).andExpect(status().isOk());
        advance(url).andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.stages[10].status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.completedAt").isString());
        advance(url).andExpect(status().isConflict());
        assertThat(queueContains(assignees[10], appId)).isFalse();
        mvc.perform(get(url + "/workflow/history")).andExpect(jsonPath("$.data.length()").value(16))
                .andExpect(jsonPath("$.data[15].action").value("WORKFLOW_COMPLETED"));
        mvc.perform(get(url)).andExpect(jsonPath("$.data.workflowStatus").value("COMPLETED"))
                .andExpect(jsonPath("$.data.stageIndex").value(10));
    }

    @Test
    void staleConcurrentAndCallerSuppliedStageCannotSkipAStage() throws Exception {
        String url = path(submit(false));
        mvc.perform(post(url + "/advance").contentType("application/json").content("{\"version\":0}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post(url + "/advance").header(ACTOR, "2").contentType("application/json").content("{}"))
                .andExpect(status().isBadRequest());
        try (var executor = Executors.newFixedThreadPool(2)) {
            var requests = executor.invokeAll(List.of(
                    () -> action(url, "advance", "{\"version\":0,\"nextStage\":\"possession_execution\"}")
                            .andReturn().getResponse().getStatus(),
                    () -> action(url, "advance", "{\"version\":0}").andReturn().getResponse().getStatus()
            ));
            assertThat(List.of(requests.get(0).get(), requests.get(1).get())).containsExactlyInAnyOrder(200, 409);
        }
        assertThat(snapshot(url).path("currentStage").path("code").asText()).isEqualTo("land_identification");
        mvc.perform(get(url + "/workflow/history")).andExpect(jsonPath("$.data.length()").value(2));
    }

    @Test
    void rejectionRequiresRemarksIsTerminalAndPreservesApplicationAndActor() throws Exception {
        String url = path(submit(false));
        action(url, "reject", "{\"version\":0,\"remarks\":\"   \"}").andExpect(status().isBadRequest());
        action(url, "reject", "{\"version\":0,\"remarks\":\"Fictional review declined.\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.stages[0].status").value("REJECTED"));
        advance(url).andExpect(status().isConflict());
        mvc.perform(get(url)).andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("SUBMITTED"));
        mvc.perform(get(url + "/workflow/history")).andExpect(jsonPath("$.data[1].actor.id").value(2))
                .andExpect(jsonPath("$.data[1].remarks").value("Fictional review declined."));
    }

    @Test
    void auditFailureRollsBackStageAndVersion() throws Exception {
        String url = path(submit(false));
        doThrow(new IllegalStateException("simulated workflow audit failure")).when(history)
                .saveAndFlush(argThat((WorkflowHistory entry) -> entry.getAction() == Action.STAGE_ADVANCED));
        advance(url).andExpect(status().isInternalServerError());
        assertThat(snapshot(url).path("version").asLong()).isZero();
        assertThat(snapshot(url).path("currentStage").path("code").asText()).isEqualTo("project_initiation");
        mvc.perform(get(url + "/workflow/history")).andExpect(jsonPath("$.data.length()").value(1));
    }

    @Test
    void globallyUniqueDepositReferencePreventsConcurrentCrossCaseDoubleRecording() throws Exception {
        long first = submit(false);
        long second = submit(false);
        configureDeposit(first);
        configureDeposit(second);
        String reference = reference();
        try (var executor = Executors.newFixedThreadPool(2)) {
            var requests = executor.invokeAll(List.of(
                    () -> deposit(path(first), 0, "1000000", reference).andReturn().getResponse().getStatus(),
                    () -> deposit(path(second), 0, "1000000", reference).andReturn().getResponse().getStatus()
            ));
            assertThat(List.of(requests.get(0).get(), requests.get(1).get())).containsExactlyInAnyOrder(200, 409);
        }
        assertThat(jdbc.queryForObject("""
                SELECT COALESCE(sum(deposited_amount), 0) FROM dhara.application_deposits WHERE application_id IN (?, ?)
                """, Long.class, first, second)).isEqualTo(1000000);
    }

    @Test
    void swaggerIncludesActorVersionAndConflictResponses() throws Exception {
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/api/applications/{id}/advance'].post.parameters[?(@.name=='X-Demo-User-Id')]").exists())
                .andExpect(jsonPath("$.paths['/api/applications/{id}/advance'].post.responses['409']").exists())
                .andExpect(jsonPath("$.components.schemas.Advance.properties.version").exists());
    }

    private void handover(String url, long id, long[] assignees, int next) throws Exception {
        mvc.perform(post(url + "/advance").header(ACTOR, Long.toString(assignees[next - 1]))
                        .contentType("application/json").content("{\"version\":" + version(url) + "}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.currentStage.code").value(ORDER.get(next)))
                .andExpect(jsonPath("$.data.stages[" + next + "].assignedUser.id").value(assignees[next]));
        assertThat(queueContains(assignees[next], id)).isTrue();
        if (assignees[next] != assignees[next - 1]) assertThat(queueContains(assignees[next - 1], id)).isFalse();
    }

    private long officerId(String email) {
        return jdbc.queryForObject("SELECT id FROM dhara.users WHERE email=?", Long.class, email);
    }

    private boolean queueContains(long actor, long id) throws Exception {
        String reference = jdbc.queryForObject("SELECT case_number FROM dhara.applications WHERE id=?", String.class, id);
        var page = data(mvc.perform(get("/api/applications/assigned-to-me").header(ACTOR, Long.toString(actor))
                        .param("search", reference)).andExpect(status().isOk()));
        return page.path("totalElements").asInt() == 1 && page.path("items").get(0).path("id").asLong() == id;
    }

    private long submit(boolean scheduled) throws Exception {
        String body = """
                {"jurisdictionId":9,"details":{"projectName":"Mhow Workflow Fixture","projectType":"HIGHWAY",
                "khasraNo":"DEMO-WF-1","piaName":"Bharat Infrastructure Demo Ltd.","piaContact":"case.desk@example.com",
                "scheduledArea":%s}}
                """.formatted(scheduled);
        return data(mvc.perform(post("/api/applications").param("submit", "true").header(ACTOR, "1")
                .contentType("application/json").content(body)).andExpect(status().isCreated())).path("id").asLong();
    }

    private void configureDeposit(long id) {
        jdbc.update("UPDATE dhara.application_deposits SET required_amount=125000000,status='PENDING' WHERE application_id=?", id);
    }

    private ResultActions advance(String url) throws Exception {
        return action(url, "advance", "{\"version\":" + version(url) + "}");
    }

    private ResultActions clear(String url, String gate, long version, boolean confirmed) throws Exception {
        return action(url, "gates/" + gate + "/satisfy", """
                {"version":%s,"demoVerified":%s,"remarks":"Fictional verification."}
                """.formatted(version, confirmed));
    }

    private ResultActions deposit(String url, long version, String amount, String reference) throws Exception {
        return mvc.perform(post(url + "/deposit").header(ACTOR, "1").contentType("application/json").content("""
                {"version":%s,"amount":%s,"referenceNumber":"%s"}
                """.formatted(version, amount, reference)));
    }

    private ResultActions action(String url, String action, String body) throws Exception {
        return mvc.perform(post(url + "/" + action).header(ACTOR, "2").contentType("application/json").content(body));
    }

    private JsonNode snapshot(String url) throws Exception {
        return data(mvc.perform(get(url + "/workflow")).andExpect(status().isOk()));
    }

    private JsonNode data(ResultActions action) throws Exception {
        return mapper.readTree(action.andReturn().getResponse().getContentAsString()).path("data");
    }

    private long version(String url) throws Exception {
        return snapshot(url).path("version").asLong();
    }

    private String reference() {
        return "SIM-" + UUID.randomUUID().toString().toUpperCase(java.util.Locale.ROOT);
    }

    private String path(long id) {
        return "/api/applications/" + id;
    }
}
