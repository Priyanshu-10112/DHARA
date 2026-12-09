package com.dhara.application.service;

import java.time.Instant;
import java.time.ZoneId;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class CaseNumberService {
    private final JdbcTemplate jdbc;
    private final ZoneId zone;

    public CaseNumberService(JdbcTemplate jdbc, @Value("${dhara.business-time-zone:Asia/Kolkata}") String zone) {
        this.jdbc = jdbc;
        this.zone = ZoneId.of(zone);
    }

    public String next(String stateCode, Instant submittedAt) {
        long sequence = jdbc.queryForObject("SELECT nextval('dhara.case_reference_seq')", Long.class);
        return String.format(Locale.ROOT, "DHARA-%s-%d-%06d", stateCode,
                submittedAt.atZone(zone).getYear(), sequence);
    }
}
