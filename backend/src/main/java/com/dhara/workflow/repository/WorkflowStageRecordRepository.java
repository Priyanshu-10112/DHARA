package com.dhara.workflow.repository;

import com.dhara.workflow.entity.WorkflowStageRecord;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorkflowStageRecordRepository extends JpaRepository<WorkflowStageRecord, Long> {
    @EntityGraph(attributePaths = {"stage", "assignedUser", "completedBy"})
    List<WorkflowStageRecord> findByWorkflowInstanceIdOrderByStageSequenceOrder(long workflowId);
}
