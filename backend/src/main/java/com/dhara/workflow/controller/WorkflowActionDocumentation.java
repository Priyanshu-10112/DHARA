package com.dhara.workflow.controller;

import com.dhara.common.dto.ApiError;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@ApiResponse(responseCode = "200", description = "Updated workflow snapshot", useReturnTypeSchema = true)
@ApiResponse(responseCode = "400", description = "Invalid action request or missing demonstration actor",
        content = @Content(schema = @Schema(implementation = ApiError.class)))
@ApiResponse(responseCode = "409", description = "Pending prerequisites, stale version or duplicate action",
        content = @Content(schema = @Schema(implementation = ApiError.class)))
@interface WorkflowActionDocumentation {
}
