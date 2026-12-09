package com.dhara.rehabilitation.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public final class RehabilitationRequests {
    private RehabilitationRequests() {}
    public enum Displacement { LANDOWNING,TENANT,DISPLACED,LIVELIHOOD_AFFECTED }
    public enum Eligibility { PENDING_ASSESSMENT,ELIGIBLE,INELIGIBLE }
    public record Family(@NotBlank @Size(max=140) String contact,@Positive Long ownerId,
                         @Min(1) @Max(30) int familySize,@NotNull Displacement displacement,
                         @NotBlank @Size(max=500) String livelihoodImpact) {}
    public record Assessment(@NotNull @PositiveOrZero Long version,@NotNull Eligibility eligibility,
                             @NotBlank @Size(max=1200) String remarks) {}
    public record Entitlement(@NotBlank @Size(max=48) String schemeCode,
                              @Positive @Digits(integer=14,fraction=2) BigDecimal amount,
                              @Positive @Digits(integer=10,fraction=4) BigDecimal quantity,@Size(max=1200) String remarks) {}
    public record Delivery(@NotNull @PositiveOrZero Long version,@NotBlank @Size(max=100) String idempotencyKey,
                           @Positive @Digits(integer=14,fraction=2) BigDecimal amount,
                           @Positive @Digits(integer=10,fraction=4) BigDecimal quantity,LocalDate deliveredOn,
                           @Positive Long evidenceVersionId,@Size(max=1200) String remarks) {}
}
