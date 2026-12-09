package com.dhara.document.controller;

import com.dhara.common.dto.ApiError;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import java.lang.annotation.*;

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@ApiResponse(responseCode = "400", description = "Invalid request, unsupported file or missing demonstration actor",
        content = @Content(schema = @Schema(implementation = ApiError.class)))
@ApiResponse(responseCode = "409", description = "Stale version or duplicate decision",
        content = @Content(schema = @Schema(implementation = ApiError.class)))
@interface DocumentMutationDocumentation {
}
