package com.dhara.application.dto;

import com.dhara.application.entity.ApplicationHistory;
import com.dhara.application.entity.ApplicationStatus;
import java.time.Instant;

public record ApplicationHistoryResponse(long id, long actorId, String actorName,
                                         ApplicationHistory.Action action, ApplicationStatus previousStatus,
                                         ApplicationStatus newStatus, String remarks, Instant createdAt) {
    public static ApplicationHistoryResponse from(ApplicationHistory entry) {
        return new ApplicationHistoryResponse(entry.getId(), entry.getActor().getId(),
                entry.getActor().getFullName(), entry.getAction(), entry.getPreviousStatus(),
                entry.getNewStatus(), entry.getRemarks(), entry.getCreatedAt());
    }
}
