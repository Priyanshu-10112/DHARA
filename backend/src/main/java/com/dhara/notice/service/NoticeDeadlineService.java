package com.dhara.notice.service;

import com.dhara.common.exception.InvalidRequestException;
import java.time.*;
import org.springframework.stereotype.Service;

@Service
public class NoticeDeadlineService {
    static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");
    private final Clock clock;

    public NoticeDeadlineService() {
        this(Clock.systemUTC());
    }

    NoticeDeadlineService(Clock clock) {
        this.clock = clock;
    }

    public LocalDate today() {
        return LocalDate.now(clock.withZone(ZONE));
    }

    record Dates(LocalDate publication, LocalDate effective, LocalDate deadline, LocalDate hearing) {}

    Dates resolve(LocalDate effective, LocalDate deadline, LocalDate hearing, Integer responseDays, boolean hearingApplicable) {
        var publication = today();
        if (effective == null) effective = publication;
        if (effective.isBefore(publication)) throw new InvalidRequestException("Effective date must be on or after publication.");
        if (deadline == null && responseDays != null) deadline = effective.plusDays(responseDays);
        if (deadline != null && (responseDays == null || deadline.isBefore(effective))) {
            throw new InvalidRequestException("Objection deadline must be applicable and on or after the effective date.");
        }
        if (hearingApplicable && hearing == null) throw new InvalidRequestException("Enter a hearing date.");
        if (hearing != null && (!hearingApplicable || hearing.isBefore(deadline == null ? effective : deadline))) {
            throw new InvalidRequestException("The hearing date must be applicable and follow the effective date or objection deadline.");
        }
        return new Dates(publication,effective,deadline,hearing);
    }
}
