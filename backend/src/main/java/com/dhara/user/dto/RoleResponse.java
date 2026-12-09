package com.dhara.user.dto;

import com.dhara.user.entity.Role;

public record RoleResponse(long id, String code, String displayName, String description) {
    public static RoleResponse from(Role role) {
        return new RoleResponse(role.getId(), role.getCode(), role.getDisplayName(), role.getDescription());
    }
}
