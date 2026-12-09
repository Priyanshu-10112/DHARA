package com.dhara.health;

import com.dhara.common.exception.BusinessRuleException;
import com.dhara.common.exception.ResourceNotFoundException;
import com.dhara.config.WebConfig;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {HealthController.class, HealthWebTest.ErrorFixture.class})
@Import({WebConfig.class, HealthWebTest.ErrorFixture.class})
class HealthWebTest {
    @Autowired
    MockMvc mvc;

    @MockitoBean
    JdbcTemplate jdbc;

    @Test
    void applicationHealthUsesInfrastructureEnvelope() throws Exception {
        mvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.message").isString())
                .andExpect(jsonPath("$.data.status").value("UP"))
                .andExpect(jsonPath("$.timestamp").isString());
    }

    @Test
    void failedDependenciesReturnUnavailableWithoutInternalDetails() throws Exception {
        when(jdbc.queryForObject("SELECT 1", Integer.class)).thenThrow(
                new DataAccessResourceFailureException("internal connection detail"));
        when(jdbc.queryForObject("SELECT PostGIS_Lib_Version()", String.class)).thenThrow(
                new DataAccessResourceFailureException("internal extension detail"));

        for (String path : new String[]{"/api/health/database", "/api/health/postgis"}) {
            mvc.perform(get(path))
                    .andExpect(status().isServiceUnavailable())
                    .andExpect(jsonPath("$.status").value(503))
                    .andExpect(jsonPath("$.path").value(path))
                    .andExpect(content().string(not(containsString("internal"))));
        }
    }

    @Test
    void preflightAllowsDemoHeaderForFrontendOrigin() throws Exception {
        mvc.perform(options("/api/health")
                        .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "PATCH")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "X-Demo-User-Id, Content-Type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, containsString("X-Demo-User-Id")));
    }

    @Test
    void preflightRejectsUnconfiguredOrigin() throws Exception {
        mvc.perform(options("/api/health")
                        .header(HttpHeaders.ORIGIN, "https://example.test")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    @Test
    void invalidBodyIncludesFieldErrors() throws Exception {
        mvc.perform(post("/api/test/validate").contentType("application/json").content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("name"))
                .andExpect(jsonPath("$.fieldErrors[0].message").isString());
    }

    @Test
    void malformedBodyAndInvalidParameterReturnBadRequest() throws Exception {
        mvc.perform(post("/api/test/validate").contentType("application/json").content("{"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The request body is missing or malformed."));

        mvc.perform(get("/api/test/errors").param("status", "invalid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors").doesNotExist());
    }

    @Test
    void domainAndUnexpectedFailuresUseConsistentErrors() throws Exception {
        for (int code : new int[]{404, 409, 500}) {
            mvc.perform(get("/api/test/errors").param("status", String.valueOf(code)))
                    .andExpect(status().is(code))
                    .andExpect(jsonPath("$.status").value(code))
                    .andExpect(jsonPath("$.timestamp").isString())
                    .andExpect(content().string(not(containsString("internal server detail"))));
        }
    }

    @RestController
    static class ErrorFixture {
        @PostMapping("/api/test/validate")
        void validate(@Valid @RequestBody Sample input) {
        }

        @GetMapping("/api/test/errors")
        void fail(@RequestParam int status) {
            switch (status) {
                case 404 -> throw new ResourceNotFoundException("Resource not found.");
                case 409 -> throw new BusinessRuleException("The action conflicts with the current state.");
                default -> throw new IllegalStateException("internal server detail");
            }
        }
    }

    record Sample(@NotBlank String name) {
    }
}
