package com.dhara.field.service;

import java.time.*;
import org.springframework.stereotype.Component;

@Component
public class FieldCalendar {
    private final Clock clock;
    public FieldCalendar() { this(Clock.systemUTC()); }
    FieldCalendar(Clock clock) { this.clock=clock; }
    public OffsetDateTime now() { return OffsetDateTime.now(clock.withZone(ZoneId.of("Asia/Kolkata"))); }
    public LocalDate today() { return now().toLocalDate(); }
}
