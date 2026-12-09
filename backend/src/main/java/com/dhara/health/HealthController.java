package com.dhara.health;

import com.dhara.common.dto.ApiResponse;
import com.dhara.common.exception.DependencyUnavailableException;
import java.util.Map;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/health")
public class HealthController {
    private final JdbcTemplate jdbc;

    public HealthController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    public ApiResponse<Map<String, String>> application() {
        return ApiResponse.ok("DHARA backend is running.", Map.of("status", "UP"));
    }

    @GetMapping("/database")
    public ApiResponse<Map<String, String>> database() {
        try {
            jdbc.queryForObject("SELECT 1", Integer.class);
            return ApiResponse.ok("Database is reachable.", Map.of("status", "UP"));
        } catch (DataAccessException exception) {
            throw new DependencyUnavailableException("Database is unavailable.", exception);
        }
    }

    @GetMapping("/postgis")
    public ApiResponse<Map<String, String>> postgis() {
        try {
            String version = jdbc.queryForObject("SELECT PostGIS_Lib_Version()", String.class);
            return ApiResponse.ok("PostGIS is available.", Map.of("status", "UP", "version", version));
        } catch (DataAccessException exception) {
            throw new DependencyUnavailableException("PostGIS is unavailable.", exception);
        }
    }
}
