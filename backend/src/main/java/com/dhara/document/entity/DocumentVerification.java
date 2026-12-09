package com.dhara.document.entity;

import com.dhara.user.entity.User;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import org.hibernate.annotations.Immutable;

@Entity
@Immutable
@Table(name = "document_verifications")
@Getter
public class DocumentVerification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Document document;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private DocumentVersion documentVersion;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "verified_by")
    private User verifiedBy;
    @Enumerated(EnumType.STRING)
    private DocumentStatus previousStatus;
    @Enumerated(EnumType.STRING)
    private DocumentStatus newStatus;
    private String remarks;
    private Instant createdAt;

    protected DocumentVerification() {
    }

    public DocumentVerification(Document document, User actor, DocumentStatus newStatus, String remarks, Instant now) {
        this.document = document;
        this.documentVersion = document.getCurrentVersion();
        this.verifiedBy = actor;
        this.previousStatus = DocumentStatus.PENDING_VERIFICATION;
        this.newStatus = newStatus;
        this.remarks = remarks;
        this.createdAt = now;
    }
}
