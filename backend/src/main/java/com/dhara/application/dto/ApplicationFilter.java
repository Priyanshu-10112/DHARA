package com.dhara.application.dto;

import com.dhara.application.entity.ApplicationDetails.ProjectType;
import com.dhara.application.entity.ApplicationStatus;
import jakarta.validation.constraints.*;

public record ApplicationFilter(ApplicationStatus status, @Positive Long jurisdictionId,
                                ProjectType projectType, @Positive Long applicantId, @Size(max = 180) String search,
                                @Min(0) @Max(1000000) Integer page, @Min(1) @Max(100) Integer size,
                                @Size(max = 40) String sort) {
}
