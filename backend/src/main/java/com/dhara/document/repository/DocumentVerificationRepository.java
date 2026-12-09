package com.dhara.document.repository;

import com.dhara.document.entity.DocumentVerification;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.*;

public interface DocumentVerificationRepository extends JpaRepository<DocumentVerification, Long> {
    @EntityGraph(attributePaths = {"documentVersion", "verifiedBy"})
    List<DocumentVerification> findByDocumentIdOrderByCreatedAtDescIdDesc(long documentId);

    @EntityGraph(attributePaths = {"documentVersion", "verifiedBy"})
    List<DocumentVerification> findByDocumentVersionIdIn(Collection<Long> versionIds);
}
