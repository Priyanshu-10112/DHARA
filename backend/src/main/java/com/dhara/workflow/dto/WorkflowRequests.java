package com.dhara.workflow.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public final class WorkflowRequests {
    private WorkflowRequests() {
    }

    public record Advance(@NotNull @PositiveOrZero @Schema(example = "0") Long version,
                          @Size(max = 1000) String remarks) {
    }

    public record Reject(@NotNull @PositiveOrZero Long version,
                         @NotBlank @Size(max = 1000) String remarks) {
    }

    public record ClearGate(@NotNull @PositiveOrZero Long version,
                            @NotNull @AssertTrue @Schema(description = "Explicit attestation of fictional checklist verification.")
                            Boolean demoVerified,
                            @Size(max = 1000) String remarks) {
    }

    public record RecordDeposit(@NotNull @PositiveOrZero Long version,
                                @NotNull @Positive @Digits(integer = 18, fraction = 2)
                                @Schema(example = "125000000.00", description = "Simulated deposit in INR.") BigDecimal amount,
                                @NotBlank @Pattern(regexp = "[A-Za-z0-9-]{3,80}")
                                @Schema(example = "SIM-IND-001") String referenceNumber) {
    }
}
