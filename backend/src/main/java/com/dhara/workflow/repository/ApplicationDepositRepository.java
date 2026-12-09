package com.dhara.workflow.repository;

import com.dhara.workflow.entity.ApplicationDeposit;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationDepositRepository extends JpaRepository<ApplicationDeposit, Long> {
    @EntityGraph(attributePaths = "recordedBy")
    Optional<ApplicationDeposit> findByApplicationId(long applicationId);
}
