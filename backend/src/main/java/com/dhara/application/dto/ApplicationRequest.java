package com.dhara.application.dto;

import com.dhara.application.entity.ApplicationDetails;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

public record ApplicationRequest(
        @Positive @Schema(example = "9") Long jurisdictionId,
        @Valid ApplicationDetails details,
        @PositiveOrZero @Schema(description = "Current draft version. Required on update.") Long version
) {
}
