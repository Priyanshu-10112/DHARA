package com.dhara.application.dto;

import com.dhara.application.entity.Application;
import com.dhara.application.entity.ApplicationDetails;
import com.dhara.application.entity.ApplicationStatus;
import com.dhara.user.dto.JurisdictionResponse;
import com.dhara.user.entity.User;
import com.dhara.workflow.entity.WorkflowInstance;
import com.dhara.workflow.entity.WorkflowTypes.Status;
import java.time.Instant;
import java.util.List;

public record ApplicationResponse(long id, String caseNumber, Applicant applicant,
                                  List<JurisdictionResponse> jurisdictionPath, ApplicationDetails details,
                                  ApplicationStatus status, Instant createdAt, Instant updatedAt,
                                  Instant submittedAt, long version, int stageIndex, String stageKey, Status workflowStatus) {
    public record Applicant(long id, String name, String email, String organization) {
    }

    public static ApplicationResponse from(Application application, List<JurisdictionResponse> jurisdictionPath,
                                           WorkflowInstance workflow) {
        User user = application.getApplicant();
        return new ApplicationResponse(application.getId(), application.getCaseNumber(),
                new Applicant(user.getId(), user.getFullName(), user.getEmail(), user.getOrganization()),
                jurisdictionPath, application.getDetails(), application.getStatus(), application.getCreatedAt(),
                application.getUpdatedAt(), application.getSubmittedAt(), application.getVersion(),
                workflow == null ? 0 : workflow.getCurrentStage().getSequenceOrder(),
                workflow == null ? "project_initiation" : workflow.getCurrentStage().getCode(),
                workflow == null ? null : workflow.getStatus());
    }
}
