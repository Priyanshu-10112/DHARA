package com.dhara.workflow.repository;

import com.dhara.workflow.entity.WorkflowStage;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorkflowStageRepository extends JpaRepository<WorkflowStage, Long> {
    @EntityGraph(attributePaths = "defaultAssignee")
    List<WorkflowStage> findByActiveTrueOrderBySequenceOrder();

    Optional<WorkflowStage> findByCodeAndActiveTrue(String code);
}
