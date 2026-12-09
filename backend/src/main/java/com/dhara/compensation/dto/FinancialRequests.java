package com.dhara.compensation.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public final class FinancialRequests {
    private FinancialRequests() {}
    public enum Method { DEMO_BANK_TRANSFER, DEMO_TREASURY_TRANSFER, DEMO_MANUAL_DISBURSEMENT }
    public enum Result { SUCCESS, FAILED, CANCELLED }
    public enum AssetType { RESIDENTIAL_STRUCTURE, COMMERCIAL_STRUCTURE, AGRICULTURAL_STRUCTURE, TREES, STANDING_CROPS,
        IRRIGATION_INFRASTRUCTURE, WATER_WELL, OTHER_ASSET }
    public record Calculate(@Positive Long ruleId, LocalDate effectiveDate, @Positive Long replaceValuationId,
                            @PositiveOrZero Long version, @Size(max=1200) String remarks) {}
    public record Review(@NotNull @PositiveOrZero Long version,@Size(max=1200) String remarks) {}
    public record Asset(@NotNull @PositiveOrZero Long version,@NotNull AssetType assetType,
                        @NotBlank @Size(max=240) String description,@NotNull @Positive @Digits(integer=10,fraction=4) BigDecimal quantity,
                        @NotBlank @Size(max=32) String unit,@NotNull @PositiveOrZero @Digits(integer=12,fraction=2) BigDecimal unitValue,
                        @Positive Long evidenceVersionId) {}
    public record Award(@Size(max=1200) String remarks) {}
    public record Hold(@NotNull @PositiveOrZero Long version,@Positive Long grievanceId,@NotBlank @Size(max=1200) String remarks) {}
    public record Payment(@NotBlank @Size(max=100) String idempotencyKey,@NotNull @Positive @Digits(integer=18,fraction=2) BigDecimal amount,
                          @NotNull Method method) {}
    public record Process(@NotNull @PositiveOrZero Long version,@NotNull Result result,@Size(max=1200) String reason) {}
    public record Retry(@NotNull @PositiveOrZero Long version,@NotBlank @Size(max=100) String idempotencyKey) {}
}
