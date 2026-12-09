package com.dhara.workflow.repository;

import com.dhara.workflow.entity.ApplicationComplianceGate;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationComplianceGateRepository extends JpaRepository<ApplicationComplianceGate, Long> {
    @EntityGraph(attributePaths = {"gate", "gate.stage", "clearedBy"})
    List<ApplicationComplianceGate> findByApplicationIdOrderByGateStageSequenceOrder(long applicationId);
}
