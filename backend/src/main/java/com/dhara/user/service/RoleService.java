package com.dhara.user.service;

import com.dhara.user.dto.RoleResponse;
import com.dhara.user.repository.RoleRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class RoleService {
    private final RoleRepository roles;

    public RoleService(RoleRepository roles) {
        this.roles = roles;
    }

    public List<RoleResponse> list() {
        return roles.findAllByOrderById().stream().map(RoleResponse::from).toList();
    }
}
