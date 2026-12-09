package com.dhara.application;

import com.dhara.application.service.CaseNumberService;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class CaseNumberServiceTest {
    @Test
    void yearUsesIndianBusinessTimeAndNumberUsesTheDatabaseSequence() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject("SELECT nextval('dhara.case_reference_seq')", Long.class)).thenReturn(5L, 6L);
        CaseNumberService service = new CaseNumberService(jdbc, "Asia/Kolkata");
        assertThat(service.next("MP", Instant.parse("2026-12-31T18:29:59Z"))).isEqualTo("DHARA-MP-2026-000005");
        assertThat(service.next("MP", Instant.parse("2026-12-31T18:30:00Z"))).isEqualTo("DHARA-MP-2027-000006");
    }
}
