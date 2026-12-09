package com.dhara.user.dto;

import com.dhara.user.entity.User;

public record UserResponse(long id, String name, String email, String role, String fullRole, String org,
                           JurisdictionResponse jurisdiction, boolean active) {
    public static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getFullName(), user.getEmail(), user.getRole().getCode(),
                user.getRole().getDisplayName(), user.getOrganization(),
                user.getJurisdiction() == null ? null : JurisdictionResponse.from(user.getJurisdiction()),
                user.isActive());
    }
}
