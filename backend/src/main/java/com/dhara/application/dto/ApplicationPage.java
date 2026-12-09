package com.dhara.application.dto;

import java.util.List;
import org.springframework.data.domain.Page;

public record ApplicationPage(List<ApplicationResponse> items, int page, int size, long totalElements, int totalPages) {
    public static ApplicationPage from(Page<ApplicationResponse> page) {
        return new ApplicationPage(page.getContent(), page.getNumber(), page.getSize(),
                page.getTotalElements(), page.getTotalPages());
    }
}
