package com.dhara.document.repository;

import com.dhara.document.entity.StageDocumentRequirement;
import java.util.List;
import org.springframework.data.jpa.repository.*;

public interface StageDocumentRequirementRepository extends JpaRepository<StageDocumentRequirement, Long> {
    @EntityGraph(attributePaths = {"workflowStage", "evidenceStage", "documentType"})
    List<StageDocumentRequirement> findByWorkflowStageCodeAndActiveTrueOrderById(String stageCode);
}
