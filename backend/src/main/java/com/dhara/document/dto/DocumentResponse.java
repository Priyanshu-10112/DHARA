package com.dhara.document.dto;

import com.dhara.document.entity.*;
import com.dhara.workflow.dto.WorkflowResponse.Actor;
import java.time.Instant;

public record DocumentResponse(long id, long applicationId, String title, String description, Type category,
                               String stageCode, String stageName, DocumentStatus status, boolean demonstrationSample,
                               long version, Actor uploadedBy, Instant createdAt, Instant updatedAt,
                               Version currentVersion, Decision decision) {
    public static DocumentResponse from(Document doc, DocumentVerification decision) {
        var stage = doc.getWorkflowStage();
        return new DocumentResponse(doc.getId(), doc.getApplication().getId(), doc.getTitle(), doc.getDescription(),
                Type.from(doc.getDocumentType()), stage.getCode(), stage.getDisplayName(), doc.getStatus(),
                doc.getSeedCode() != null, doc.getVersion(), Actor.from(doc.getUploadedBy()), doc.getCreatedAt(),
                doc.getUpdatedAt(), Version.from(doc.getCurrentVersion()), decision == null ? null : Decision.from(decision));
    }

    public record Type(String code, String displayName, String description) {
        public static Type from(DocumentType type) {
            return new Type(type.getCode(), type.getDisplayName(), type.getDescription());
        }
    }

    public record Version(long id, int versionNumber, String filename, String contentType, long fileSize,
                          String sha256Checksum, Actor uploadedBy, String uploadRemarks, Instant createdAt) {
        public static Version from(DocumentVersion version) {
            return new Version(version.getId(), version.getVersionNumber(), version.getOriginalFileName(),
                    version.getContentType(), version.getFileSize(), version.getSha256Checksum(),
                    Actor.from(version.getUploadedBy()), version.getUploadRemarks(), version.getCreatedAt());
        }
    }

    public record Decision(long id, long versionId, int versionNumber, Actor actor, DocumentStatus previousStatus,
                           DocumentStatus status, String remarks, Instant createdAt) {
        public static Decision from(DocumentVerification decision) {
            var version = decision.getDocumentVersion();
            return new Decision(decision.getId(), version.getId(), version.getVersionNumber(),
                    Actor.from(decision.getVerifiedBy()), decision.getPreviousStatus(), decision.getNewStatus(),
                    decision.getRemarks(), decision.getCreatedAt());
        }
    }
}
