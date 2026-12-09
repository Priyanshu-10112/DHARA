package com.dhara.user.service;

import com.dhara.common.exception.InvalidRequestException;
import com.dhara.common.exception.ResourceNotFoundException;
import com.dhara.user.dto.UserResponse;
import com.dhara.user.entity.User;
import com.dhara.user.repository.RoleRepository;
import com.dhara.user.repository.UserRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class UserService {
    private final UserRepository users;
    private final RoleRepository roles;

    public UserService(UserRepository users, RoleRepository roles) {
        this.users = users;
        this.roles = roles;
    }

    public List<UserResponse> list(String roleCode) {
        List<User> results;
        if (roleCode == null) {
            results = users.findByActiveTrueOrderById();
        } else {
            if (!roles.existsByCode(roleCode)) {
                throw new InvalidRequestException("Provide a supported role code, such as lao.");
            }
            results = users.findByActiveTrueAndRoleCodeOrderById(roleCode);
        }
        return results.stream().map(UserResponse::from).toList();
    }

    public UserResponse findActive(long id) {
        return users.findByIdAndActiveTrue(id)
                .map(UserResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Active demonstration user not found."));
    }
}
