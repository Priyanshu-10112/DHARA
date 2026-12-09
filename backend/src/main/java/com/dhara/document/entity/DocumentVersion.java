package com.dhara.document.entity;

import com.dhara.document.storage.FileStorageService.ValidatedFile;
import com.dhara.user.entity.User;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import org.hibernate.annotations.Immutable;

@Entity
@Immutable
@Table(name = "document_versions")
@Getter
public class DocumentVersion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Document document;
    private int versionNumber;
    private String originalFileName;
    private String storageKey;
    private String contentType;
    private long fileSize;
    @Column(name = "sha256_checksum")
    private String sha256Checksum;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "uploaded_by")
    private User uploadedBy;
    private String uploadRemarks;
    private Instant createdAt;

    protected DocumentVersion() {
    }

    public DocumentVersion(Document document, int number, ValidatedFile file, String storageKey, User actor,
                           String remarks, Instant now) {
        this.document = document;
        this.versionNumber = number;
        this.originalFileName = file.filename();
        this.storageKey = storageKey;
        this.contentType = file.contentType();
        this.fileSize = file.bytes().length;
        this.sha256Checksum = file.checksum();
        this.uploadedBy = actor;
        this.uploadRemarks = remarks;
        this.createdAt = now;
    }
}
