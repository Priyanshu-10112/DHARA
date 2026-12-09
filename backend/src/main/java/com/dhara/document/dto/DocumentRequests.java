package com.dhara.document.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;
import org.springframework.web.multipart.MultipartFile;

public final class DocumentRequests {
    private DocumentRequests() {
    }

    public record Upload(@NotNull @Schema(type = "string", format = "binary") MultipartFile file, @NotBlank @Size(max = 50) @Schema(example = "DETAILED_PROJECT_REPORT") String documentTypeCode,
                         @NotBlank @Size(max = 48) @Schema(example = "project_initiation") String workflowStageCode,
                         @NotBlank @Size(max = 180) String title, @Size(max = 2000) String description,
                         @Size(max = 1000) String remarks) {
    }

    public record NewVersion(@NotNull @Schema(type = "string", format = "binary") MultipartFile file, @NotNull @Positive Long expectedVersionId,
                             @Size(max = 1000) String remarks) {
    }

    public record Decision(@NotNull @Positive Long expectedVersionId, @Size(max = 1000) String remarks) {
    }
}
