package com.dhara.workflow.repository;

import com.dhara.workflow.entity.WorkflowInstance;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;

public interface WorkflowInstanceRepository extends JpaRepository<WorkflowInstance, Long> {
    @EntityGraph(attributePaths = "currentStage")
    Optional<WorkflowInstance> findByApplicationId(long applicationId);

    @EntityGraph(attributePaths = "currentStage")
    List<WorkflowInstance> findByApplicationIdIn(Collection<Long> applicationIds);

    boolean existsByApplicationId(long applicationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select w from WorkflowInstance w where w.application.id = :applicationId")
    Optional<WorkflowInstance> findForChange(long applicationId);
}
