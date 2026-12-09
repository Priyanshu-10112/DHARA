package com.dhara.field.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public final class FieldRequests {
    private FieldRequests() {}
    public enum Priority { LOW,MEDIUM,HIGH,CRITICAL }
    public enum Source { DEMO_COORDINATE,MANUAL_ENTRY,BROWSER_GEOLOCATION,IMAGE_METADATA }
    public enum IssueCategory { LAND_ACCESS_RESTRICTION,BOUNDARY_DISCREPANCY,OWNERSHIP_DISCREPANCY,MEASUREMENT_DISCREPANCY,
        MISSING_LAND_RECORD,ENVIRONMENTAL_CONCERN,INFRASTRUCTURE_OBSTRUCTION,COMMUNITY_OBJECTION,
        REHABILITATION_DELAY,WEATHER_DELAY,RESOURCE_SHORTAGE,OTHER }
    public record Task(@NotBlank @Size(max=48) String typeCode,@NotBlank @Size(max=180) String title,
                       @NotBlank @Size(max=4000) String description,@NotNull LocalDate plannedDate,@NotNull Priority priority,
                       @Size(max=100) List<@NotNull @Positive Long> parcelIds,@Positive Long officerId) {}
    public record Action(@NotNull @PositiveOrZero Long version,@Size(max=2000) String remarks) {}
    public record Assign(@NotNull @PositiveOrZero Long version,@NotNull @Positive Long officerId,@NotBlank @Size(max=2000) String remarks) {}
    public record Progress(@NotNull @PositiveOrZero Long version,@NotNull @Min(0) @Max(100) Integer progress,
                           @Size(max=2000) String remarks) {}
    public record Point(@NotNull @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude,
                        @NotNull @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
                        @PositiveOrZero @Digits(integer=8,fraction=2) BigDecimal accuracyMetres,
                        OffsetDateTime capturedAt,@NotNull Source source) {}
    public record Inspection(@NotNull @PositiveOrZero Long version,@Positive Long replacesId,@NotNull @Positive Long parcelId,
                             @NotNull LocalDate date,@Valid @NotNull Point location,
                             @NotBlank @Size(max=6000) String observations,@Size(max=6000) String findings,
                             @Size(max=3000) String correctiveAction) {}
    public record DailyItem(@NotNull @Positive Long parcelId,@NotNull @Min(0) @Max(100) Integer progress,
                            @Size(max=300) String measurement) {}
    public record Daily(@NotNull @PositiveOrZero Long version,@Positive Long replacesId,@NotNull LocalDate date,
                        @NotBlank @Size(max=3000) String planned,@NotBlank @Size(max=6000) String completed,
                        @NotBlank @Size(max=3000) String pending,@Size(max=3000) String challenges,
                        @NotBlank @Size(max=3000) String nextPlan,@Size(max=100) List<@NotNull @Valid DailyItem> items) {}
    public record Issue(@NotNull IssueCategory category,@NotBlank @Size(max=180) String title,
                        @NotBlank @Size(max=4000) String description,@NotNull Priority priority,@NotNull LocalDate dueDate,
                        @Positive Long parcelId,@Positive Long taskId,@Positive Long grievanceId) {}
    public record EvidenceLink(@NotNull @PositiveOrZero Long version,@NotNull @Positive Long documentVersionId,
                               @NotBlank @Size(max=48) String category,@NotBlank @Size(max=400) String caption) {}
    public record Possession(@NotNull @Positive Long parcelId,@NotNull @Positive @Digits(integer=14,fraction=4) BigDecimal area,
                             @NotNull LocalDate date,@NotBlank @Size(max=100) String idempotencyKey,
                             @NotNull @Positive Long documentVersionId,@Size(max=2000) String remarks) {}
    public record Handover(@NotNull @PositiveOrZero Long version,@NotNull @Positive @Digits(integer=14,fraction=4) BigDecimal area,
                           @NotNull LocalDate date,@NotBlank @Size(max=100) String idempotencyKey,
                           @NotNull @Positive Long receiverId,@Positive Long documentVersionId,@Size(max=2000) String remarks) {}
}
