package com.dhara.workflow.repository;

import com.dhara.workflow.entity.ComplianceGate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComplianceGateRepository extends JpaRepository<ComplianceGate, Long> {
    List<ComplianceGate> findAllByOrderById();
}
