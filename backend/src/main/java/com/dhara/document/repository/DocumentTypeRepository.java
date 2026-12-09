package com.dhara.document.repository;

import com.dhara.document.entity.DocumentType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DocumentTypeRepository extends JpaRepository<DocumentType, Long> {
    List<DocumentType> findByActiveTrueOrderById();
    Optional<DocumentType> findByCodeAndActiveTrue(String code);
}
