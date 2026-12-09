package com.dhara.workflow.repository;

import com.dhara.workflow.entity.WorkflowHistory;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorkflowHistoryRepository extends JpaRepository<WorkflowHistory, Long> {
    @EntityGraph(attributePaths = {"actor", "previousStage", "newStage"})
    List<WorkflowHistory> findByApplicationIdOrderByCreatedAtAscIdAsc(long applicationId);

    boolean existsByDepositReference(String reference);
}
