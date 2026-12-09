package com.dhara.user.repository;

import com.dhara.user.entity.Jurisdiction;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JurisdictionRepository extends JpaRepository<Jurisdiction, Long> {
    List<Jurisdiction> findAllByOrderById();
}
