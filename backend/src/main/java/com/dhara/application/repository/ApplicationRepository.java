package com.dhara.application.repository;

import com.dhara.application.entity.Application;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.*;

public interface ApplicationRepository extends JpaRepository<Application, Long>, JpaSpecificationExecutor<Application> {
    @Override
    @EntityGraph(attributePaths = {"applicant", "jurisdiction"})
    Page<Application> findAll(Specification<Application> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"applicant", "jurisdiction"})
    Optional<Application> findById(Long id);

    @EntityGraph(attributePaths = {"applicant", "jurisdiction"})
    Optional<Application> findByCaseNumber(String caseNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select app from Application app where app.id = :id")
    Optional<Application> findForSubmission(long id);
}
