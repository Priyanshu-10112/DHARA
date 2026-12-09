package com.dhara.user.dto;

import com.dhara.user.entity.Jurisdiction;

public record JurisdictionResponse(long id, String name, String code, Jurisdiction.Type type, Long parentId) {
    public static JurisdictionResponse from(Jurisdiction jurisdiction) {
        return new JurisdictionResponse(jurisdiction.getId(), jurisdiction.getName(), jurisdiction.getCode(),
                jurisdiction.getType(), jurisdiction.getParent() == null ? null : jurisdiction.getParent().getId());
    }
}
