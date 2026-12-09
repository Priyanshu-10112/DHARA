package com.dhara.document.entity;

import com.dhara.application.entity.Application;
import com.dhara.user.entity.User;
import com.dhara.workflow.entity.WorkflowStage;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;

@Entity
@Table(name = "documents")
@Getter
public class Document {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Application application;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private DocumentType documentType;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private WorkflowStage workflowStage;
    private String title;
    private String description;
    private String seedCode;
    @ManyToOne(fetch = FetchType.LAZY)
    private DocumentVersion currentVersion;
    @Enumerated(EnumType.STRING)
    private DocumentStatus status;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "uploaded_by")
    private User uploadedBy;
    private Instant createdAt;
    private Instant updatedAt;
    @Version
    private long version;

    protected Document() {
    }

    public Document(Application application, DocumentType documentType, WorkflowStage workflowStage, String title,
                    String description, String seedCode, User uploadedBy, Instant now) {
        this.application = application;
        this.documentType = documentType;
        this.workflowStage = workflowStage;
        this.title = title;
        this.description = description;
        this.seedCode = seedCode;
        this.uploadedBy = uploadedBy;
        this.createdAt = now;
        this.updatedAt = now;
        this.status = DocumentStatus.PENDING_VERIFICATION;
    }

    public void replaceWith(DocumentVersion currentVersion, Instant now) {
        this.currentVersion = currentVersion;
        decide(DocumentStatus.PENDING_VERIFICATION, now);
    }

    public void decide(DocumentStatus status, Instant now) {
        this.status = status;
        this.updatedAt = now;
    }
}
