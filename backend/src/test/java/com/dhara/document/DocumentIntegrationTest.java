package com.dhara.document;

import com.dhara.notice.service.NoticePrerequisites;
import com.dhara.document.entity.DocumentVersion;
import com.dhara.document.repository.DocumentVersionRepository;
import com.dhara.document.service.DemoDocumentInitializer;
import com.dhara.document.storage.FileStorageService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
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
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"dhara.notices.provision-demo=false","dhara.grievances.provision-demo=false","dhara.financial.provision-demo=false","dhara.field.provision-demo=false"})
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@EnabledIfEnvironmentVariable(named = "DHARA_RUN_DB_TESTS", matches = "true")
class DocumentIntegrationTest {
    private static final String ACTOR = "X-Demo-User-Id";
    private static final String INITIATION = "project_initiation";
    private static final Path ROOT = temporaryRoot();

    @Autowired MockMvc mvc;
    @MockitoBean NoticePrerequisites noticeRequirements;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired DemoDocumentInitializer initializer;
    @Autowired FileStorageService storage;
    @MockitoSpyBean DocumentVersionRepository versions;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("dhara.documents.storage-path", ROOT::toString);
        registry.add("dhara.documents.max-file-size", () -> "8KB");
    }

    @Test
    @Transactional
    void provisionsSeventeenOpenableSamplesOnceAndPreservesDecisions() throws Exception {
        var docs = data(mvc.perform(get("/api/applications/1/documents")).andExpect(status().isOk()));
        assertThat(docs.size()).isEqualTo(17);
        for (var doc : docs) {
            assertThat(doc.path("demonstrationSample").asBoolean()).isTrue();
            long id = doc.path("id").asLong();
            mvc.perform(get("/api/documents/{id}/preview", id))
                    .andExpect(status().isOk()).andExpect(content().contentType("application/pdf"))
                    .andExpect(header().string("Content-Disposition", containsString("inline")));
        }

        var first = docs.get(0);
        long id = first.path("id").asLong();
        long version = first.path("currentVersion").path("id").asLong();
        decision(id, "verify", version, "Verified fictional sample.").andExpect(status().isOk());
        initializer.run(null);
        mvc.perform(get("/api/applications/1/documents")).andExpect(jsonPath("$.data.length()").value(17));
        mvc.perform(get("/api/documents/{id}", id)).andExpect(jsonPath("$.data.status").value("VERIFIED"));
        mvc.perform(get("/api/documents/{id}/history", id)).andExpect(jsonPath("$.data.length()").value(1));
        assertThat(jdbc.queryForList("SELECT version FROM dhara.flyway_schema_history WHERE success", String.class))
                .contains("10", "11");
    }

    @Test
    void uploadsRejectsReplacesAndStreamsHistoricalVersions() throws Exception {
        long app = submit();
        JsonNode upload = data(upload(app, "DETAILED_PROJECT_REPORT", INITIATION, "Evidence upload", pdf())
                .andExpect(status().isCreated()));
        long id = upload.path("id").asLong();
        long first = upload.path("currentVersion").path("id").asLong();
        assertThat(upload.path("currentVersion").path("sha256Checksum").asText()).matches("[a-f0-9]{64}");
        mvc.perform(get("/api/applications/{id}/documents", app).param("category", "DETAILED_PROJECT_REPORT")
                .param("stage", INITIATION).param("status", "PENDING_VERIFICATION"))
                .andExpect(jsonPath("$.data[0].id").value(id));
        mvc.perform(get("/api/documents/{id}/download", id))
                .andExpect(status().isOk()).andExpect(header().string("Content-Disposition", containsString("attachment")))
                .andExpect(content().bytes(pdf().getBytes()));
        decision(id, "reject", first, " ").andExpect(status().isBadRequest());
        decision(id, "reject", first, "Fictional scope needs clarification.").andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.decision.actor.id").value(7));
        decision(id, "reject", first, "Duplicate.").andExpect(status().isConflict());
        long second = data(replace(id, first).andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING_VERIFICATION"))
                .andExpect(jsonPath("$.data.currentVersion.versionNumber").value(2)))
                .path("currentVersion").path("id").asLong();
        decision(id, "verify", first, "Stale.").andExpect(status().isConflict());
        decision(id, "verify", second, "Corrected evidence verified.").andExpect(status().isOk());
        mvc.perform(get("/api/documents/{id}/versions/{version}/download", id, first))
                .andExpect(status().isOk()).andExpect(content().bytes(pdf().getBytes()));
        mvc.perform(get("/api/documents/{id}/versions", id)).andExpect(jsonPath("$.data.length()").value(2));
        mvc.perform(get("/api/documents/{id}/history", id))
                .andExpect(jsonPath("$.data[0].status").value("VERIFIED"))
                .andExpect(jsonPath("$.data[1].status").value("REJECTED"));
        mvc.perform(get("/api/documents/{id}/versions/999999/download", id)).andExpect(status().isNotFound());
    }

    @Test
    void malformedUploadsFailAndUnavailablePhysicalFilesAreReported() throws Exception {
        long app = submit();
        upload(app, "NOT_A_TYPE", INITIATION, "Invalid", pdf()).andExpect(status().isBadRequest());
        upload(app, "DETAILED_PROJECT_REPORT", "not_a_stage", "Invalid", pdf()).andExpect(status().isBadRequest());
        upload(app, "DETAILED_PROJECT_REPORT", INITIATION, "Invalid",
                new MockMultipartFile("file", "empty.pdf", "application/pdf", new byte[0])).andExpect(status().isBadRequest());
        upload(app, "DETAILED_PROJECT_REPORT", INITIATION, "Invalid",
                new MockMultipartFile("file", "bad.pdf", "application/pdf", "fake".getBytes())).andExpect(status().isBadRequest());
        upload(app, "DETAILED_PROJECT_REPORT", INITIATION, "Invalid",
                new MockMultipartFile("file", "bad.bin", "application/octet-stream", "fake".getBytes())).andExpect(status().isBadRequest());
        upload(app, "DETAILED_PROJECT_REPORT", INITIATION, "Too large",
                new MockMultipartFile("file", "large.pdf", "application/pdf", new byte[8193])).andExpect(status().isPayloadTooLarge());
        mvc.perform(multipart("/api/applications/{id}/documents", app).file(pdf()).param("title", "No actor")
                .param("workflowStageCode", INITIATION).param("documentTypeCode", "DETAILED_PROJECT_REPORT"))
                .andExpect(status().isBadRequest());

        var created = data(upload(app, "DETAILED_PROJECT_REPORT", INITIATION, "Missing file", pdf()).andExpect(status().isCreated()));
        long id = created.path("id").asLong();
        String key = jdbc.queryForObject("SELECT storage_key FROM dhara.document_versions WHERE document_id=?", String.class, id);
        storage.remove(key);
        mvc.perform(get("/api/documents/{id}/preview", id)).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("The stored document file is missing."));
        decision(id, "verify", created.path("currentVersion").path("id").asLong(), "Unable to verify.").andExpect(status().isNotFound());
        mvc.perform(get("/api/applications/{id}/documents/requirements", app))
                .andExpect(jsonPath("$.data[0].state").value("FILE_MISSING"));
    }

    @Test
    void simultaneousReplacementsWithSameVersionRecordOnlyOneNewFile() throws Exception {
        long app = submit();
        var uploaded = data(upload(app, "DETAILED_PROJECT_REPORT", INITIATION, "Concurrent", pdf()).andExpect(status().isCreated()));
        long id = uploaded.path("id").asLong();
        long expected = uploaded.path("currentVersion").path("id").asLong();
        try (var executor = Executors.newFixedThreadPool(2)) {
            var futures = executor.invokeAll(List.of(
                    () -> replace(id, expected).andReturn().getResponse().getStatus(),
                    () -> replace(id, expected).andReturn().getResponse().getStatus()));
            assertThat(List.of(futures.get(0).get(), futures.get(1).get())).containsExactlyInAnyOrder(201, 409);
        }
        mvc.perform(get("/api/documents/{id}/versions", id)).andExpect(jsonPath("$.data.length()").value(2));
        assertThat(fileCount(ROOT.resolve(Long.toString(app)))).isEqualTo(2);
    }

    @Test
    void persistenceFailureRemovesOnlyTheNewFile() throws Exception {
        long app = submit();
        var uploaded = data(upload(app, "DETAILED_PROJECT_REPORT", INITIATION, "Rollback", pdf()).andExpect(status().isCreated()));
        long id = uploaded.path("id").asLong();
        long old = uploaded.path("currentVersion").path("id").asLong();
        doThrow(new IllegalStateException("simulated persistence failure")).when(versions)
                .save(argThat((DocumentVersion entry) -> entry != null && entry.getVersionNumber() == 2));
        replace(id, old).andExpect(status().isInternalServerError());
        assertThat(fileCount(ROOT.resolve(Long.toString(app)))).isEqualTo(1);
        mvc.perform(get("/api/documents/{id}/preview", id)).andExpect(content().bytes(pdf().getBytes()));
        mvc.perform(get("/api/documents/{id}/versions", id)).andExpect(jsonPath("$.data.length()").value(1));
    }

    @Test
    void workflowBlocksPendingEvidenceIgnoresFutureEvidenceAndAdvancesOnceVerified() throws Exception {
        long app = submit();
        upload(app, "POSSESSION_CERTIFICATE", "possession_execution", "Future draft", pdf()).andExpect(status().isCreated());
        advance(app, 0).andExpect(status().isConflict()).andExpect(jsonPath("$.message", containsString("Upload required evidence")));
        long firstId = uploadAndVerify(app, "DETAILED_PROJECT_REPORT", INITIATION);
        advance(app, 0).andExpect(status().isConflict()).andExpect(jsonPath("$.message", containsString("Land Acquisition Proposal")));
        uploadAndVerify(app, "ACQUISITION_PROPOSAL", INITIATION);
        uploadAndVerify(app, "ADMINISTRATIVE_APPROVAL", INITIATION);
        mvc.perform(get("/api/applications/{id}/documents/requirements", app))
                .andExpect(jsonPath("$.data[0].state").value("SATISFIED"));
        advance(app, 0).andExpect(status().isOk()).andExpect(jsonPath("$.data.currentStage.code").value("land_identification"));
        mvc.perform(get("/api/documents/{id}", firstId)).andExpect(jsonPath("$.data.status").value("VERIFIED"));
        String reference = jdbc.queryForObject("SELECT case_number FROM dhara.applications WHERE id=?", String.class, app);
        mvc.perform(get("/api/applications/assigned-to-me").header(ACTOR, "7").param("search", reference))
                .andExpect(jsonPath("$.data.totalElements").value(0));
    }

    @Test
    void gatesRequireVerifiedEvidenceAndAReplacementBlocksEvenAfterClearance() throws Exception {
        long app = submit();
        moveFixture(app, "declaration_measurement");
        var staged = data(upload(app, "DECLARATION_PUBLICATION_EVIDENCE", "declaration_measurement", "Sample declaration", pdf())
                .andExpect(status().isCreated()));
        long id = staged.path("id").asLong();
        long version = staged.path("currentVersion").path("id").asLong();
        uploadAndVerify(app, "LAND_MEASUREMENT_REPORT", "declaration_measurement");
        clear(app, 0).andExpect(status().isConflict()).andExpect(jsonPath("$.message", containsString("Verify the current version")));
        decision(id, "verify", version, "Verified fixture.").andExpect(status().isOk());
        clear(app, 0).andExpect(status().isOk());
        long replacement = data(replace(id, version).andExpect(status().isCreated())).path("currentVersion").path("id").asLong();
        advance(app, 1).andExpect(status().isConflict()).andExpect(jsonPath("$.message", containsString("Verify the current version")));
        decision(id, "verify", replacement, "Rechecked fixture.").andExpect(status().isOk());
        advance(app, 1).andExpect(status().isOk()).andExpect(jsonPath("$.data.currentStage.code").value("enquiry_valuation"));
    }

    @Test
    void nonApplicableScheduledAreaGateStillAllowsAdvancementAfterDocumentChecks() throws Exception {
        long app = submit();
        moveFixture(app, "sia_public_hearing");
        uploadAndVerify(app, "SOCIAL_IMPACT_ASSESSMENT", "sia_public_hearing");
        uploadAndVerify(app, "PUBLIC_HEARING_MINUTES", "sia_public_hearing");
        advance(app, 0).andExpect(status().isOk()).andExpect(jsonPath("$.data.currentStage.code").value("statutory_notifications"));
    }

    @Test
    void swaggerDescribesMultipartAndExpectedVersion() throws Exception {
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/api/applications/{id}/documents'].post.requestBody.content['multipart/form-data']").exists())
                .andExpect(jsonPath("$.paths['/api/documents/{id}/verify'].post.responses['409']").exists());
    }

    private long uploadAndVerify(long app, String category, String stage) throws Exception {
        var document = data(upload(app, category, stage, "Test evidence", pdf()).andExpect(status().isCreated()));
        long id = document.path("id").asLong();
        decision(id, "verify", document.path("currentVersion").path("id").asLong(), null).andExpect(status().isOk());
        return id;
    }

    private void moveFixture(long app, String stage) {
        long stageId = jdbc.queryForObject("SELECT id FROM dhara.workflow_stages WHERE code=?", Long.class, stage);
        long workflow = jdbc.queryForObject("SELECT id FROM dhara.workflow_instances WHERE application_id=?", Long.class, app);
        jdbc.update("""
                UPDATE dhara.workflow_stage_records SET status='COMPLETED',started_at=now(),completed_at=now(),completed_by=7
                WHERE workflow_instance_id=? AND stage_id<?
                """, workflow, stageId);
        jdbc.update("UPDATE dhara.workflow_stage_records SET status='ACTIVE',started_at=now() WHERE workflow_instance_id=? AND stage_id=?", workflow, stageId);
        jdbc.update("UPDATE dhara.workflow_instances SET current_stage_id=? WHERE id=?", stageId, workflow);
    }

    private ResultActions clear(long app, long version) throws Exception {
        return mvc.perform(post("/api/applications/{id}/gates/s19_2/satisfy", app)
                .header(ACTOR, "7").contentType("application/json")
                .content("{\"version\":" + version + ",\"demoVerified\":true}"));
    }

    private ResultActions advance(long app, long version) throws Exception {
        return mvc.perform(post("/api/applications/{id}/advance", app).header(ACTOR, "7").contentType("application/json")
                .content("{\"version\":" + version + "}"));
    }

    private long submit() throws Exception {
        return data(mvc.perform(post("/api/applications").param("submit", "true").header(ACTOR, "1")
                .contentType("application/json").content("""
                    {"jurisdictionId":9,"details":{"projectName":"Mhow Evidence Fixture","projectType":"HIGHWAY",
                    "khasraNo":"DEMO-1","piaName":"Demo Infrastructure","piaContact":"desk@example.com"}}
                    """)).andExpect(status().isCreated())).path("id").asLong();
    }

    private ResultActions upload(long app, String category, String stage, String title, MockMultipartFile file) throws Exception {
        return mvc.perform(multipart("/api/applications/{id}/documents", app).file(file).header(ACTOR, "1")
                .param("documentTypeCode", category).param("workflowStageCode", stage).param("title", title));
    }

    private ResultActions replace(long id, long expected) throws Exception {
        return mvc.perform(multipart("/api/documents/{id}/versions", id).file(pdf()).header(ACTOR, "1")
                .param("expectedVersionId", Long.toString(expected)).param("remarks", "Revised fixture."));
    }

    private ResultActions decision(long id, String action, long version, String remarks) throws Exception {
        var body = mapper.createObjectNode().put("expectedVersionId", version);
        if (remarks != null) body.put("remarks", remarks);
        return mvc.perform(post("/api/documents/{id}/{action}", id, action).header(ACTOR, "7")
                .contentType("application/json").content(mapper.writeValueAsString(body)));
    }

    private MockMultipartFile pdf() throws Exception {
        try (var stream = new ClassPathResource("demo-documents/detailed_project_report.pdf").getInputStream()) {
            return new MockMultipartFile("file", "fixture.pdf", "application/pdf", stream);
        }
    }

    private JsonNode data(ResultActions result) throws Exception {
        return mapper.readTree(result.andReturn().getResponse().getContentAsString()).path("data");
    }

    private long fileCount(Path path) throws Exception {
        try (var files = Files.walk(path)) { return files.filter(Files::isRegularFile).count(); }
    }

    private static Path temporaryRoot() {
        try {
            return Files.createTempDirectory("dhara-document-test-");
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
    }
}
