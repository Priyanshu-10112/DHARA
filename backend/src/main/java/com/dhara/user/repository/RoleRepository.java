package com.dhara.user.repository;

import com.dhara.user.entity.Role;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RoleRepository extends JpaRepository<Role, Long> {
    List<Role> findAllByOrderById();

    boolean existsByCode(String code);
}
