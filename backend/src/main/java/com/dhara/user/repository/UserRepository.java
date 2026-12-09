package com.dhara.user.repository;

import com.dhara.user.entity.User;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Long> {
    @EntityGraph(attributePaths = {"role", "jurisdiction"})
    List<User> findByActiveTrueOrderById();

    @EntityGraph(attributePaths = {"role", "jurisdiction"})
    List<User> findByActiveTrueAndRoleCodeOrderById(String roleCode);

    @EntityGraph(attributePaths = {"role", "jurisdiction"})
    Optional<User> findByIdAndActiveTrue(long id);
}
