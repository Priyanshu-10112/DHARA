package com.dhara.gis;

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
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "DHARA_RUN_DB_TESTS", matches = "true")
class GisIntegrationTest {
    private static final String ACTOR = "X-Demo-User-Id";
    private static final Path STORAGE = temp();
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("dhara.documents.storage-path", STORAGE::toString);
    }

    @Test
    void migrationsSeedEightyFourFictionalParcelsAndFortyEightPositiveIntersections() throws Exception {
        assertThat(jdbc.queryForList("SELECT version FROM dhara.flyway_schema_history WHERE success",String.class)).contains("12","13");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM dhara.land_parcels WHERE source_type='DEMO_SEED'",Integer.class))
                .isEqualTo(84);
        assertThat(jdbc.queryForList("SELECT DISTINCT ST_SRID(geometry) FROM dhara.land_parcels",Integer.class)).containsExactly(4326);
        assertThat(jdbc.queryForList("""
                SELECT indexname FROM pg_indexes WHERE schemaname='dhara' AND indexdef LIKE '%USING gist%'
                """, String.class)).contains("land_parcel_geometry_gix","acquisition_geometry_gix","application_parcel_intersection_gix");

        var summary = data(mvc.perform(get("/api/applications/DHARA-MP-2026-000001/gis/summary")).andExpect(status().isOk()));
        assertThat(summary.path("affectedParcelCount").asInt()).isEqualTo(48);
        assertThat(summary.path("fullParcelCount").asInt()).isPositive();
        assertThat(summary.path("partialParcelCount").asInt()).isPositive();
        double boundary = summary.path("boundary").path("calculatedArea").path("hectares").asDouble();
        assertThat(boundary).isBetween(124.8,125.3);
        assertThat(summary.path("uniqueAffectedArea").path("hectares").asDouble()).isBetween(124.8,125.3);

        mvc.perform(get("/api/applications/1/gis/boundary/geojson").param("download","true"))
                .andExpect(content().contentType("application/geo+json"))
                .andExpect(header().string("Content-Disposition",containsString(".geojson")))
                .andExpect(jsonPath("$.type").value("FeatureCollection"))
                .andExpect(jsonPath("$.features[0].geometry.type").value("MultiPolygon"));
        mvc.perform(get("/api/applications/1/gis/parcels/geojson").param("nearby","true"))
                .andExpect(jsonPath("$.features.length()").value(84))
                .andExpect(jsonPath("$.features[0].properties.affectedArea.hectares").isNumber())
                .andExpect(jsonPath("$.features[0].properties.owners").doesNotExist());
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM dhara.parcel_ownerships o JOIN dhara.land_parcels p ON p.id=o.parcel_id
                WHERE p.source_type='DEMO_SEED' AND o.ownership_type='JOINT'
                """,Integer.class)).isPositive();
    }

    @Test
    void canLookupBothIdentifiersWithBboxAndJurisdictionFilters() throws Exception {
        var result = data(mvc.perform(get("/api/land-parcels/search").param("khasraNumber","116/1")));
        var parcel = result.path("features").get(0).path("properties");
        long id = parcel.path("id").asLong();
        mvc.perform(get("/api/land-parcels/search").param("ulpin",parcel.path("ulpin").asText().toLowerCase()))
                .andExpect(jsonPath("$.data.features[0].properties.id").value(id));
        mvc.perform(get("/api/land-parcels/geojson").param("bbox","75.54,22.83,75.59,22.88").param("jurisdictionId","5"))
                .andExpect(jsonPath("$.features.length()").value(84));
        mvc.perform(get("/api/land-parcels/geojson").param("bbox","78.0,22.83,79.0,22.88"))
                .andExpect(jsonPath("$.features").isEmpty());
        mvc.perform(get("/api/land-parcels/geojson").param("bbox","78,22,75,23")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/land-parcels/{id}/owners",id)).andExpect(jsonPath("$.data[0].ownershipShare").isNumber());
    }

    @Test
    void enforcesScopedKhasraUniqueUlpinsAndOwnershipShares() throws Exception {
        long village = jurisdiction("MP-IND-MHOW-DEMO");
        long dewas = jurisdiction("MP-DEWAS-SONKATCH-DEMO");
        var geometry = rectangle(75.90,22.8,75.91,22.81);
        createParcel(village,"QA-01/1","DEMO-QA-SCOPE-01",geometry,90).andExpect(status().isBadRequest());
        var parcel = data(createParcel(village,"QA-01/1","DEMO-QA-SCOPE-01",geometry,100).andExpect(status().isCreated()));
        mvc.perform(get("/api/land-parcels/{id}/owners",parcel.path("id").asLong()))
                .andExpect(jsonPath("$.data[0].ownershipShare").value(100));
        createParcel(village,"QA-01/1","DEMO-QA-SCOPE-02",geometry,100).andExpect(status().isConflict());
        createParcel(dewas,"QA-01/1","DEMO-QA-SCOPE-02",rectangle(76.23,22.97,76.24,22.98),100).andExpect(status().isCreated());
        createParcel(dewas,"QA-02/1","DEMO-QA-SCOPE-02",geometry,100).andExpect(status().isConflict());
        mvc.perform(get("/api/land-parcels/search").param("khasraNumber","QA-01/1"))
                .andExpect(jsonPath("$.data.features.length()").value(2));
    }

    @Test
    void clipsParcelsExcludesZeroAreaContactsAndUnionsOverlapAreas() throws Exception {
        long village = jurisdiction("MP-IND-MHOW-DEMO");
        createParcel(village,"QA-A","DEMO-QA-OVERLAP-A",rectangle(75.70,22.80,75.71,22.81),100).andExpect(status().isCreated());
        createParcel(village,"QA-B","DEMO-QA-OVERLAP-B",rectangle(75.705,22.80,75.715,22.81),100).andExpect(status().isCreated());
        createParcel(village,"QA-C","DEMO-QA-OVERLAP-C",rectangle(75.718,22.80,75.721,22.81),100).andExpect(status().isCreated());
        createParcel(village,"QA-EDGE","DEMO-QA-OVERLAP-EDGE",rectangle(75.72,22.80,75.73,22.81),100).andExpect(status().isCreated());
        long app = submit();
        newBoundary(app,rectangle(75.70,22.80,75.72,22.81)).andExpect(status().isCreated());
        long other = submit();
        newBoundary(other,rectangle(75.701,22.802,75.704,22.803)).andExpect(status().isCreated());
        var summary = data(mvc.perform(get(gis(app)+"/summary")).andExpect(status().isOk()));
        assertThat(summary.path("affectedParcelCount").asInt()).isEqualTo(3);
        assertThat(summary.path("fullParcelCount").asInt()).isEqualTo(2);
        assertThat(summary.path("partialParcelCount").asInt()).isEqualTo(1);
        assertThat(summary.path("parcelOverlapCount").asInt()).isEqualTo(1);
        assertThat(summary.path("applicationOverlapCount").asInt()).isEqualTo(1);
        assertThat(summary.path("uniqueAffectedArea").path("hectares").asDouble())
                .isLessThan(summary.path("summedAffectedArea").path("hectares").asDouble());
        decision(app,"verify",1,"").andExpect(status().isBadRequest());
        decision(app,"verify",1,"Reviewed the fictional overlap warnings.").andExpect(status().isOk());
    }

    @Test
    void previewAndImportPersistOnlyOnCommitWithSourceAndVersioning() throws Exception {
        long app = submit();
        var geometry = rectangle(75.82,22.8,75.83,22.81);
        var file = new MockMultipartFile("file","survey.geojson","application/geo+json",geometry.toString().getBytes());
        mvc.perform(multipart(gis(app)+"/import/preview").file(file).header(ACTOR,"9"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.preview.features[0].geometry.type").value("MultiPolygon"));
        mvc.perform(get(gis(app)+"/boundary")).andExpect(status().isNotFound());

        var kml = new MockMultipartFile("file","survey.kml","application/vnd.google-earth.kml+xml",("""
                <kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><Polygon><outerBoundaryIs>
                <LinearRing><coordinates>75.82,22.8 75.83,22.8 75.83,22.81 75.82,22.81 75.82,22.8</coordinates></LinearRing>
                </outerBoundaryIs></Polygon></Placemark></kml>
                """).getBytes());
        mvc.perform(multipart(gis(app)+"/import").file(kml).param("name","Imported boundary").header(ACTOR,"9"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.sourceType").value("KML"))
                .andExpect(jsonPath("$.data.sourceFileReference").value("survey.kml"))
                .andExpect(jsonPath("$.data.sourceSha256").isString());
        decision(app,"reject",1," ").andExpect(status().isBadRequest());
        decision(app,"reject",1,"Refine the fictional corridor.").andExpect(status().isOk());
        replace(app,1,geometry).andExpect(status().isOk()).andExpect(jsonPath("$.data.version").value(2))
                .andExpect(jsonPath("$.data.status").value("PENDING_VERIFICATION"));
        decision(app,"verify",1,"Stale").andExpect(status().isConflict());
        mvc.perform(get(gis(app)+"/history")).andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].actorName").value("Amit Singh"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM dhara.acquisition_boundaries WHERE application_id=?",Integer.class,app))
                .isEqualTo(2);

        try (var executor = Executors.newFixedThreadPool(2)) {
            var results = executor.invokeAll(List.of(
                    () -> replace(app,2,geometry).andReturn().getResponse().getStatus(),
                    () -> replace(app,2,geometry).andReturn().getResponse().getStatus()));
            assertThat(List.of(results.get(0).get(), results.get(1).get())).containsExactlyInAnyOrder(200,409);
        }
    }

    @Test
    void actualWorkflowRequiresBothSurveyDocumentsAndVerifiedGeometry() throws Exception {
        long app = submit();
        long village = jurisdiction("MP-IND-MHOW-DEMO");
        var geometry = rectangle(75.86,22.88,75.861,22.881);
        createParcel(village,"QA-SURVEY","DEMO-QA-SURVEY",geometry,100).andExpect(status().isCreated());
        newBoundary(app,geometry).andExpect(status().isCreated());
        // Put only this disposable secondary case at the survey stage to isolate the GIS prerequisite.
        long flow = jdbc.queryForObject("SELECT id FROM dhara.workflow_instances WHERE application_id=?",Long.class,app);
        jdbc.update("UPDATE dhara.workflow_stage_records SET status='COMPLETED',completed_by=7,completed_at=now() WHERE workflow_instance_id=? AND status='ACTIVE'",flow);
        jdbc.update("UPDATE dhara.workflow_stage_records SET status='ACTIVE',started_at=now() WHERE workflow_instance_id=? AND stage_id=2",flow);
        jdbc.update("UPDATE dhara.workflow_instances SET current_stage_id=2 WHERE id=?",flow);
        advance(app).andExpect(status().isConflict()).andExpect(jsonPath("$.message",containsString("Verify the current acquisition boundary")));
        decision(app,"verify",1,"Geometry checked.").andExpect(status().isOk());
        advance(app).andExpect(status().isConflict()).andExpect(jsonPath("$.message",containsString("Upload required evidence")));
        for (String type : List.of("LAND_SURVEY_REPORT","LAND_OWNERSHIP_RECORD","CADASTRAL_MAP")) uploadAndVerify(app,type);
        advance(app).andExpect(status().isOk()).andExpect(jsonPath("$.data.currentStage.code").value("sia_public_hearing"));
    }

    @Test
    void documentsSpatialEndpointsInSwagger() throws Exception {
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/api/applications/{id}/gis/import/preview'].post.requestBody.content['multipart/form-data']").exists())
                .andExpect(jsonPath("$.paths['/api/applications/{id}/gis/verify'].post.parameters[?(@.name=='X-Demo-User-Id')]").exists());
    }

    private ResultActions advance(long app) throws Exception {
        return mvc.perform(post("/api/applications/{id}/advance",app).header(ACTOR,"9")
                .contentType("application/json").content("{\"version\":0}"));
    }

    private void uploadAndVerify(long app,String type) throws Exception {
        byte[] content = new ClassPathResource("demo-documents/preliminary_notification.pdf").getContentAsByteArray();
        var upload = data(mvc.perform(multipart("/api/applications/{id}/documents",app)
                .file(new MockMultipartFile("file","synthetic.pdf","application/pdf",content))
                .param("workflowStageCode","land_identification").param("documentTypeCode",type).param("title","Synthetic survey fixture evidence")
                .header(ACTOR,"1")).andExpect(status().isCreated()));
        mvc.perform(post("/api/documents/{id}/verify",upload.path("id").asLong()).header(ACTOR,"9").contentType("application/json")
                .content("{\"expectedVersionId\":"+upload.path("currentVersion").path("id").asLong()+"}")).andExpect(status().isOk());
    }

    private ResultActions createParcel(long jurisdiction,String khasra,String ulpin,JsonNode geometry,int share) throws Exception {
        var request = json.createObjectNode().put("jurisdictionId",jurisdiction).put("khasraNumber",khasra).put("ulpin",ulpin)
                .put("landUseType","AGRICULTURAL").put("recordedAreaHectares",1);
        request.set("geometry",geometry);
        request.putArray("owners").addObject().put("fullName","Asha Bhadoriya (Demo)").put("ownerType","INDIVIDUAL").put("ownershipShare",share);
        return mvc.perform(post("/api/land-parcels").header(ACTOR,"9").contentType("application/json").content(request.toString()));
    }

    private ResultActions newBoundary(long app,JsonNode geometry) throws Exception {
        var body = json.createObjectNode().put("name","Fictional test corridor").set("geometry",geometry);
        return mvc.perform(post(gis(app)+"/boundary").header(ACTOR,"9").contentType("application/json").content(body.toString()));
    }

    private ResultActions replace(long app,int version,JsonNode geometry) throws Exception {
        var body = json.createObjectNode().put("name","Fictional replacement").put("expectedVersion",version).set("geometry",geometry);
        return mvc.perform(put(gis(app)+"/boundary").header(ACTOR,"9").contentType("application/json").content(body.toString()));
    }

    private ResultActions decision(long app,String action,int version,String remarks) throws Exception {
        var body=json.createObjectNode().put("expectedVersion",version).put("remarks",remarks);
        return mvc.perform(post(gis(app)+"/"+action).header(ACTOR,"9").contentType("application/json").content(body.toString()));
    }

    private JsonNode rectangle(double west,double south,double east,double north) throws Exception {
        var shape=json.createObjectNode().put("type","Polygon");
        var ring=shape.putArray("coordinates").addArray();
        for (double[] p : new double[][]{{west,south},{east,south},{east,north},{west,north},{west,south}}) ring.addArray().add(p[0]).add(p[1]);
        return shape;
    }

    private long submit() throws Exception {
        return data(mvc.perform(post("/api/applications").param("submit","true").header(ACTOR,"1").contentType("application/json")
                .content("""
                {"jurisdictionId":9,"details":{"projectName":"Mhow synthetic GIS fixture","projectType":"HIGHWAY","khasraNo":"DEMO-GIS-1",
                "piaName":"Demo Infrastructure","piaContact":"gis-fixture@example.com"}}
                """)).andExpect(status().isCreated())).path("id").asLong();
    }

    private long jurisdiction(String code) {
        return jdbc.queryForObject("SELECT id FROM dhara.jurisdictions WHERE code=?",Long.class,code);
    }

    private JsonNode data(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString()).path("data");
    }

    private String gis(long app) {
        return "/api/applications/"+app+"/gis";
    }

    private static Path temp() {
        try { return Files.createTempDirectory("dhara-gis-document-test-"); }
        catch (Exception exception) { throw new IllegalStateException(exception); }
    }
}
