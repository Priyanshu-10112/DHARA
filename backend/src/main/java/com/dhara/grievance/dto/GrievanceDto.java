package com.dhara.grievance.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.LocalTime;

public final class GrievanceDto {
    private GrievanceDto() {}

    public enum Kind { GENERAL_GRIEVANCE, ACQUISITION_OBJECTION }
    public enum Priority { LOW, MEDIUM, HIGH, CRITICAL }
    public enum Outcome { ACCEPTED, PARTIALLY_ACCEPTED, REJECTED, REFERRED_TO_OTHER_AUTHORITY, WITHDRAWN_BY_COMPLAINANT }

    public record Registration(@NotBlank @Size(max=64) String applicationReference,
            @NotBlank @Size(max=64) String categoryCode, @NotNull Kind type,
            @NotBlank @Size(max=180) String title,@NotBlank @Size(max=6000) String description,
            @NotBlank @Size(max=1800) String requestedResolution,@Positive Long parcelId,@Positive Long noticeId) {}
    public record Action(@NotNull @PositiveOrZero Long version,@Size(max=1800) String remarks) {}
    public record Assignment(@NotNull @PositiveOrZero Long version,@NotNull @Positive Long officerId,
                             @NotBlank @Size(max=1800) String remarks,Priority priority) {}
    public record Hearing(@NotNull @PositiveOrZero Long version,@NotNull LocalDate date,@NotNull LocalTime time,
                          @NotBlank @Size(max=180) String location,@NotBlank @Size(max=1200) String purpose,
                          @Size(max=1800) String remarks) {}
    public record HearingDecision(@NotNull @PositiveOrZero Long version,@Size(max=2500) String outcome,
                                  @NotBlank @Size(max=1800) String remarks) {}
    public record Response(@NotNull @PositiveOrZero Long version,@NotBlank @Size(max=3000) String text,boolean internal) {}
    public record Resolution(@NotNull @PositiveOrZero Long version,@NotNull Outcome outcome,
                             @NotBlank @Size(max=3500) String findings,@NotBlank @Size(max=2500) String decision,
                             @Size(max=1800) String correctiveAction) {}
    public record DocumentLink(@NotNull @PositiveOrZero Long version,@NotNull @Positive Long documentVersionId) {}
    public record Filter(@Size(max=180) String search,@Size(max=64) String category,@Size(max=30) String type,
                         @Size(max=24) String status,@Size(max=12) String priority,@Size(max=64) String applicationReference,
                         @Positive Long assignedOfficerId,@Positive Long jurisdictionId,
                         LocalDate from,LocalDate to,@Pattern(regexp="ON_TRACK|DUE_SOON|OVERDUE|COMPLETED") String deadlineStatus,
                         @Min(0) @Max(100000) Integer page,@Min(1) @Max(100) Integer size,
                         @Pattern(regexp="newest|oldest") String sort) {}
}
