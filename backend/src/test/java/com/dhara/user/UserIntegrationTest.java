package com.dhara.user;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "DHARA_RUN_DB_TESTS", matches = "true")
class UserIntegrationTest {
    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void migrationsSeedAllSelectableRolesAndTheJurisdictionHierarchy() throws Exception {
        List<String> versions = jdbc.queryForList("""
                SELECT version FROM dhara.flyway_schema_history
                WHERE success AND version IN ('2', '3') ORDER BY version
                """, String.class);
        assertThat(versions).containsExactly("2", "3");

        mvc.perform(get("/api/roles"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].code", contains("lrb", "lao", "district", "state", "central", "rr", "pia", "policy", "citizen")));

        mvc.perform(get("/api/users"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].role", containsInAnyOrder("lrb", "lao", "district", "state", "central", "rr", "pia", "policy", "lao", "rr", "district", "state", "citizen", "citizen", "citizen", "citizen", "citizen")))
                .andExpect(jsonPath("$.data[7].jurisdiction").value(org.hamcrest.Matchers.nullValue()));

        mvc.perform(get("/api/jurisdictions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[15].code").value("MP-DEWAS-SONKATCH-DEMO"));

        mvc.perform(get("/api/jurisdictions/16"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.type").value("VILLAGE"))
                .andExpect(jsonPath("$.data.parentId").value(12));

        mvc.perform(get("/api/jurisdictions/999999")).andExpect(status().isNotFound());
        mvc.perform(get("/api/jurisdictions/0")).andExpect(status().isBadRequest());
    }

    @Test
    void userDtoAndRoleFilterUseRepositoryData() throws Exception {
        mvc.perform(get("/api/users").param("role", "lao"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].id").value(2))
                .andExpect(jsonPath("$.data[0].role").value("lao"));

        mvc.perform(get("/api/users").param("role", "unsupported"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Provide a supported role code, such as lao."));

        mvc.perform(get("/api/users/2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Priya Mishra"))
                .andExpect(jsonPath("$.data.fullRole").value("Land Acquisition Officer"))
                .andExpect(jsonPath("$.data.email").value("priya.mishra@example.com"))
                .andExpect(jsonPath("$.data.active").value(true))
                .andExpect(jsonPath("$.data.jurisdiction.parentId").value(5))
                .andExpect(jsonPath("$.data.createdAt").doesNotHaveJsonPath());

        mvc.perform(get("/api/users/-1")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/users/999999")).andExpect(status().isNotFound());
    }

    @Test
    void currentUserOnlyResolvesTheRequestedActor() throws Exception {
        mvc.perform(get("/api/users/me").header("X-Demo-User-Id", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.role").value("lao"));
        mvc.perform(get("/api/users/me").header("X-Demo-User-Id", "6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.role").value("rr"));
        mvc.perform(get("/api/users/me"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("X-Demo-User-Id is required."));

        for (String invalid : List.of("abc", "0", "-1", "999999999999999999999")) {
            mvc.perform(get("/api/users/me").header("X-Demo-User-Id", invalid))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("X-Demo-User-Id must be a positive integer."));
        }
        mvc.perform(get("/api/users/me").header("X-Demo-User-Id", "999999"))
                .andExpect(status().isNotFound());
    }

    @Test
    @Transactional
    void inactiveUsersCannotBeSelectedOrListed() throws Exception {
        jdbc.update("UPDATE dhara.users SET active = false WHERE id = 2");

        mvc.perform(get("/api/users/2")).andExpect(status().isNotFound());
        mvc.perform(get("/api/users/me").header("X-Demo-User-Id", "2")).andExpect(status().isNotFound());
        mvc.perform(get("/api/users").param("role", "lao"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].name", contains("Amit Singh")));
    }

    @Test
    void databaseEnforcesUniqueEmailAndValidReferences() {
        assertThatThrownBy(() -> jdbc.update("""
                INSERT INTO dhara.users (full_name, email, role_id)
                VALUES ('Isha Kulkarni', 'priya.mishra@example.com', 2)
                """)).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("""
                INSERT INTO dhara.users (full_name, email, role_id)
                VALUES ('Isha Kulkarni', 'isha.kulkarni@example.com', 999999)
                """)).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("""
                INSERT INTO dhara.jurisdictions (name, code, type, parent_id)
                VALUES ('Malwa Vihar (Demo)', 'MP-INVALID-DEMO', 'VILLAGE', 999999)
                """)).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("""
                INSERT INTO dhara.roles (code, display_name) VALUES ('lao', 'Land Acquisition Officer')
                """)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void openApiAndCorsDescribeDemoActorHeader() throws Exception {
        mvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paths['/api/users/me'].get.parameters[0].name").value("X-Demo-User-Id"))
                .andExpect(jsonPath("$.paths['/api/users/me'].get.responses['200']").exists())
                .andExpect(jsonPath("$.paths['/api/users/me'].get.responses['400']").exists())
                .andExpect(jsonPath("$.paths['/api/jurisdictions/{id}'].get.responses['200']").exists());

        mvc.perform(options("/api/users/me")
                        .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "X-Demo-User-Id"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, containsString("X-Demo-User-Id")));
    }
}
