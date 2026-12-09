package com.dhara.application;

import com.dhara.application.entity.ApplicationHistory.Action;
import com.dhara.application.entity.ApplicationStatus;
import com.dhara.application.service.ApplicationHistoryService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "DHARA_RUN_DB_TESTS", matches = "true")
class ApplicationIntegrationTest {
    private static final String ACTOR = "X-Demo-User-Id";
    private static final String CASE = "DHARA-MP-2026-000001";
    private static final String FORM = """
            {"jurisdictionId":9,"details":{"projectName":"Mhow Link Road Fixture","projectType":"HIGHWAY",
            "khasraNo":"DEMO-MHOW-190","piaName":"Bharat Infrastructure Demo Ltd.",
            "piaContact":"mhow.desk@example.com","proposedLandArea":25,"areaUnit":"HECTARES",
            "estimatedProjectCost":125000000}}
            """;

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    @MockitoSpyBean ApplicationHistoryService history;

    @Test
    void flywayCreatesPrimaryCaseWithUnadvancedWorkflowAndHistory() throws Exception {
        assertThat(jdbc.queryForList("""
                SELECT version FROM dhara.flyway_schema_history WHERE success ORDER BY installed_rank
                """, String.class)).contains("4", "5");
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM dhara.applications WHERE id BETWEEN 1 AND 6
                """, Integer.class)).isEqualTo(6);
        mvc.perform(get("/api/applications/" + CASE))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(1))
                .andExpect(jsonPath("$.data.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.data.stageIndex").value(0))
                .andExpect(jsonPath("$.data.stageKey").value("project_initiation"))
                .andExpect(jsonPath("$.data.applicant.id").value(1))
                .andExpect(jsonPath("$.data.jurisdictionPath[4].name").value("Depalpur"))
                .andExpect(jsonPath("$.data.details.proposedLandArea").value(125))
                .andExpect(jsonPath("$.data.details.estimatedProjectCost").value(8500000000L))
                .andExpect(jsonPath("$.data.details.estimatedParcels").value(48))
                .andExpect(jsonPath("$.data.details.estimatedFamilies").value(72));
        mvc.perform(get("/api/applications/" + CASE + "/history"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].action").value("CREATED"))
                .andExpect(jsonPath("$.data[1].action").value("SUBMITTED"));
    }

    @Test
    void incompleteDraftCanBeEditedButCannotSubmitUntilComplete() throws Exception {
        long id = create("{}", "7");
        mvc.perform(post("/api/applications/{id}/submit", id).header(ACTOR, "7"))
                .andExpect(status().isBadRequest());
        mvc.perform(json(put("/api/applications/{id}", id), withVersion(FORM, 0), "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(1))
                .andExpect(jsonPath("$.data.applicant.id").value(7));
        mvc.perform(json(put("/api/applications/{id}", id), withVersion(FORM, 0), "1"))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/applications/{id}/submit", id).header(ACTOR, "7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.data.caseNumber").isString())
                .andExpect(jsonPath("$.data.submittedAt").isString());
        mvc.perform(get("/api/applications/{id}/history", id))
                .andExpect(jsonPath("$.data.length()").value(3))
                .andExpect(jsonPath("$.data[1].action").value("UPDATED"))
                .andExpect(jsonPath("$.data[1].actorId").value(1));
        mvc.perform(post("/api/applications/{id}/submit", id).header(ACTOR, "7")).andExpect(status().isConflict());
        mvc.perform(json(put("/api/applications/{id}", id), withVersion(FORM, 2), "7")).andExpect(status().isConflict());
        mvc.perform(delete("/api/applications/{id}", id).header(ACTOR, "7")).andExpect(status().isMethodNotAllowed());
    }

    @Test
    void directSubmitIsAtomicAndInvalidReferencesReturnConsistentErrors() throws Exception {
        mvc.perform(json(post("/api/applications").param("submit", "true"), FORM, "1"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("SUBMITTED"));
        mvc.perform(json(post("/api/applications"), "{\"jurisdictionId\":999999}", "1"))
                .andExpect(status().isBadRequest());
        mvc.perform(json(post("/api/applications"), "{\"details\":{\"proposedLandArea\":-1}}", "1"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/applications").contentType("application/json").content("{}"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/applications/my")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/applications/999999")).andExpect(status().isNotFound());
        mvc.perform(get("/api/applications/no-id")).andExpect(status().isBadRequest());
    }

    @Test
    void historyFailureRollsBackSubmission() throws Exception {
        long id = create(FORM, "1");
        doThrow(new IllegalStateException("simulated history failure")).when(history)
                .append(argThat(app -> app.getId() == id), any(), eq(Action.SUBMITTED), eq(ApplicationStatus.DRAFT), any());

        mvc.perform(post("/api/applications/{id}/submit", id).header(ACTOR, "1"))
                .andExpect(status().isInternalServerError());
        mvc.perform(get("/api/applications/{id}", id))
                .andExpect(jsonPath("$.data.status").value("DRAFT"))
                .andExpect(jsonPath("$.data.caseNumber").value(org.hamcrest.Matchers.nullValue()));
        mvc.perform(get("/api/applications/{id}/history", id)).andExpect(jsonPath("$.data.length()").value(1));
    }

    @Test
    void concurrentSubmissionAssignsUniqueReferencesAndRejectsDuplicate() throws Exception {
        long first = create(FORM, "1");
        long second = create(FORM, "7");
        try (var executor = Executors.newFixedThreadPool(3)) {
            var requests = executor.invokeAll(List.of(
                    () -> submit(first), () -> submit(second), () -> submit(first)
            ));
            var results = List.of(requests.get(0).get(), requests.get(1).get(), requests.get(2).get());
            assertThat(results).containsExactlyInAnyOrder(200, 200, 409);
        }
        assertThat(jdbc.queryForList("SELECT case_number FROM dhara.applications WHERE id IN (?, ?)",
                String.class, first, second)).hasSize(2).doesNotHaveDuplicates();
    }

    @Test
    void simultaneousDraftEditsCannotBothUseTheSameVersion() throws Exception {
        long id = create(FORM, "1");
        try (var executor = Executors.newFixedThreadPool(2)) {
            var requests = executor.invokeAll(List.of(
                    () -> update(id, withVersion(FORM, 0)),
                    () -> update(id, withVersion(FORM.replace("Mhow Link Road Fixture", "Mhow Link Revision"), 0))
            ));
            assertThat(List.of(requests.get(0).get(), requests.get(1).get())).containsExactlyInAnyOrder(200, 409);
        }
        mvc.perform(get("/api/applications/{id}/history", id)).andExpect(jsonPath("$.data.length()").value(2));
    }

    @Test
    void listsSupportApplicantScopeSearchFiltersAndStablePages() throws Exception {
        mvc.perform(get("/api/applications/my").header(ACTOR, "1").param("search", CASE)
                        .param("status", "SUBMITTED").param("jurisdictionId", "5")
                        .param("projectType", "HIGHWAY").param("size", "1").param("sort", "projectName,asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.items[0].caseNumber").value(CASE));
        mvc.perform(get("/api/applications/my").header(ACTOR, "7").param("search", CASE))
                .andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(get("/api/applications").param("page", "1").param("size", "1").param("sort", "id,asc"))
                .andExpect(jsonPath("$.data.items[0].id").value(2));
        mvc.perform(get("/api/applications").param("sort", "applicant.email")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/applications").param("size", "101")).andExpect(status().isBadRequest());
        mvc.perform(get("/v3/api-docs"))
                .andExpect(jsonPath("$.paths['/api/applications/{id}/submit'].post.parameters[?(@.name=='X-Demo-User-Id')]").exists());
    }

    private long create(String body, String actor) throws Exception {
        String response = mvc.perform(json(post("/api/applications"), body, actor)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("DRAFT"))
                .andReturn().getResponse().getContentAsString();
        return mapper.readTree(response).path("data").path("id").asLong();
    }

    private String withVersion(String body, int version) {
        return "{\"version\":" + version + "," + body.substring(1);
    }

    private MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body, String actor) {
        return request.header(ACTOR, actor).contentType("application/json").content(body);
    }

    private int submit(long id) throws Exception {
        return mvc.perform(post("/api/applications/{id}/submit", id).header(ACTOR, "1"))
                .andReturn().getResponse().getStatus();
    }

    private int update(long id, String request) throws Exception {
        return mvc.perform(json(put("/api/applications/{id}", id), request, "1"))
                .andReturn().getResponse().getStatus();
    }
}
