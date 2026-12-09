package com.dhara.grievance.service;

import java.time.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class GrievanceDeadlineService {
    public static final ZoneId ZONE=ZoneId.of("Asia/Kolkata");
    private final Clock clock;
    private final int acknowledgementDays;
    private final int resolutionDays;

    @Autowired
    public GrievanceDeadlineService(@Value("${dhara.grievances.acknowledgement-days:2}") int acknowledgementDays,
                                    @Value("${dhara.grievances.resolution-days:30}") int resolutionDays) {
        this(Clock.systemUTC(),acknowledgementDays,resolutionDays);
    }

    GrievanceDeadlineService(Clock clock,int acknowledgementDays,int resolutionDays) {
        if (acknowledgementDays<1 || resolutionDays<1) throw new IllegalArgumentException("Grievance deadlines must be positive.");
        this.clock=clock;
        this.acknowledgementDays=acknowledgementDays;
        this.resolutionDays=resolutionDays;
    }

    public OffsetDateTime now() { return OffsetDateTime.now(clock.withZone(ZONE)); }
    public LocalDate today() { return now().toLocalDate(); }
    OffsetDateTime acknowledgementDue(OffsetDateTime submitted) { return submitted.plusDays(acknowledgementDays); }
    OffsetDateTime resolutionDue(OffsetDateTime submitted) { return submitted.plusDays(resolutionDays); }

    static final String DEADLINE = """
            CASE WHEN g.status IN ('RESOLVED','REJECTED','CLOSED') THEN 'COMPLETED'
                 WHEN due.target < :now THEN 'OVERDUE'
                 WHEN due.target <= :soon THEN 'DUE_SOON'
                 ELSE 'ON_TRACK' END
            """;

    static final String TARGET = """
            CROSS JOIN LATERAL (SELECT LEAST(
                CASE WHEN g.acknowledged_at IS NULL THEN g.acknowledgement_due_at END,
                CASE WHEN g.first_response_at IS NULL THEN g.response_due_at END,
                g.resolution_due_at) target) due
            """;
}
