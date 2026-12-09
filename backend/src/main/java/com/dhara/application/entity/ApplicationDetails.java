package com.dhara.application.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Embeddable
public record ApplicationDetails(
        @Size(max = 180) String projectName,
        @Enumerated(EnumType.STRING) ProjectType projectType,
        @Size(max = 180) String applicantOrganization,
        @Size(max = 4000) String purpose,
        @Size(max = 8000) String description,
        @Size(max = 120) String village,
        @Size(max = 80) String khasraNo,
        @Size(max = 180) String piaName,
        @Size(max = 180) String piaContact,
        @Email @Size(max = 254) String piaEmail,
        Boolean siaConducted,
        LocalDate publicHearingDate,
        @PositiveOrZero @Digits(integer = 14, fraction = 4) BigDecimal proposedLandArea,
        @Enumerated(EnumType.STRING) AreaUnit areaUnit,
        @PositiveOrZero @Digits(integer = 18, fraction = 2) BigDecimal estimatedProjectCost,
        @PositiveOrZero Integer estimatedParcels,
        @PositiveOrZero Integer estimatedFamilies,
        Boolean scheduledArea
) {
    public enum ProjectType {
        HIGHWAY, RAILWAY, IRRIGATION, INDUSTRIAL, RENEWABLE, URBAN
    }

    public enum AreaUnit {
        ACRES, HECTARES
    }
}
