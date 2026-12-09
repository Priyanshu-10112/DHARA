package com.dhara.application.repository;

import com.dhara.application.entity.ApplicationHistory;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationHistoryRepository extends JpaRepository<ApplicationHistory, Long> {
    @EntityGraph(attributePaths = "actor")
    List<ApplicationHistory> findByApplicationIdOrderByCreatedAtAscIdAsc(long applicationId);
}
