package com.dhara.grievance.service;

import java.time.*;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class GrievanceDeadlineServiceTest {
    @Test
    void clockUsesKolkataDateAndConfiguredServiceTargets() {
        var clock=Clock.fixed(Instant.parse("2026-12-09T20:00:00Z"),ZoneOffset.UTC);
        var service=new GrievanceDeadlineService(clock,2,30);
        assertThat(service.today()).isEqualTo(LocalDate.of(2026,12,10));
        assertThat(service.acknowledgementDue(service.now())).isEqualTo(service.now().plusDays(2));
        assertThat(service.resolutionDue(service.now())).isEqualTo(service.now().plusDays(30));
    }
}
