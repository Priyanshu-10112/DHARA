package com.dhara.document.repository;

import com.dhara.document.entity.Document;
import com.dhara.document.entity.DocumentStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;

public interface DocumentRepository extends JpaRepository<Document, Long> {
    @EntityGraph(attributePaths = {"documentType", "workflowStage", "uploadedBy", "currentVersion", "currentVersion.uploadedBy"})
    @Query("""
        select d from Document d
        where d.application.id = :applicationId and (:category is null or d.documentType.code = :category)
        and (:stage is null or d.workflowStage.code = :stage) and (:status is null or d.status = :status)
        order by d.workflowStage.sequenceOrder, d.id
        """)
    List<Document> list(long applicationId, String category, String stage, DocumentStatus status);

    Optional<Document> findByApplicationIdAndSeedCode(long applicationId, String seedCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Document d where d.id = :id")
    Optional<Document> lockById(long id);

    @Query("select d.application.id from Document d where d.id = :id")
    Optional<Long> findApplicationId(long id);
}
