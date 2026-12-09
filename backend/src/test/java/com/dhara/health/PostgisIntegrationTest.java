package com.dhara.health;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "DHARA_RUN_DB_TESTS", matches = "true")
class PostgisIntegrationTest {
    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void applicationStartsAndFlywayRecordsPostgisMigration() {
        Boolean applied = jdbc.queryForObject("""
                SELECT success FROM dhara.flyway_schema_history WHERE version = '1'
                """, Boolean.class);
        assertThat(applied).isTrue();
    }

    @Test
    void infrastructureEndpointsUseRealPostgresAndPostgis() throws Exception {
        mvc.perform(get("/api/health/database"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("UP"));

        mvc.perform(get("/api/health/postgis"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").isNotEmpty());

        mvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.components").doesNotExist());
    }

    @Test
    void openApiMetadataAndSwaggerUiAreAvailable() throws Exception {
        mvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.info.title").value("DHARA Backend API"))
                .andExpect(jsonPath("$.info.version").value("1.0.0"));

        mvc.perform(get("/swagger-ui.html"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/swagger-ui/index.html"));

        mvc.perform(get("/swagger-ui/index.html"))
                .andExpect(status().isOk());
    }
}
