package com.dhara.document.repository;

import com.dhara.document.entity.DocumentVersion;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;

public interface DocumentVersionRepository extends JpaRepository<DocumentVersion, Long> {
    @EntityGraph(attributePaths = "uploadedBy")
    List<DocumentVersion> findByDocumentIdOrderByVersionNumberDesc(long documentId);
    Optional<DocumentVersion> findByDocumentIdAndVersionNumber(long documentId, int versionNumber);
    Optional<DocumentVersion> findByDocumentIdAndId(long documentId, long versionId);
}
