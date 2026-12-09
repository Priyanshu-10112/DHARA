package com.dhara.application.controller;

import com.dhara.application.dto.*;
import com.dhara.application.service.ApplicationService;
import com.dhara.common.dto.ApiError;
import com.dhara.user.context.DemoUserContext;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import com.dhara.common.dto.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/applications")
@Tag(name = "Applications", description = "Unauthenticated demonstration intake. Drafts may be edited and submitted. Submitted cases await officer review.")
@io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400", description = "Invalid request or missing actor when required",
        content = @Content(schema = @Schema(implementation = ApiError.class)))
public class ApplicationController {
    private final ApplicationService applications;

    public ApplicationController(ApplicationService applications) {
        this.applications = applications;
    }

    @GetMapping
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Successful response", useReturnTypeSchema = true)
    @Operation(summary = "Search and filter application records",
            description = "Zero-based pagination. Sort by id, updatedAt, createdAt, submittedAt, caseNumber or projectName. Invalid filters return 400.")
    public ApiResponse<ApplicationPage> list(@Valid @ParameterObject @ModelAttribute ApplicationFilter filter) {
        return ApiResponse.ok("Applications.", applications.list(filter, false));
    }

    @GetMapping({"/my", "/me"})
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404", description = "Requested application or demonstration actor not found",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Successful response", useReturnTypeSchema = true)
    @Operation(summary = "List applications belonging to the selected applicant",
            description = "The header identifies a demonstration actor. An invalid actor returns 400 or 404.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "1")
    public ApiResponse<ApplicationPage> mine(@Valid @ParameterObject @ModelAttribute ApplicationFilter filter) {
        return ApiResponse.ok("Applicant applications.", applications.list(filter, true));
    }

    @GetMapping("/assigned-to-me")
    @Operation(summary = "List pending work for the selected demonstration actor",
            description = "Matches the active stage's named assignee or its responsible role when no active assignee exists.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "7")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Assigned applications", useReturnTypeSchema = true)
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404", description = "Demonstration actor not found",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    public ApiResponse<ApplicationPage> assignedToMe(@Valid @ParameterObject @ModelAttribute ApplicationFilter filter) {
        return ApiResponse.ok("Assigned applications.", applications.assignedToMe(filter));
    }

    @GetMapping("/{id}")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404", description = "Requested application or demonstration actor not found",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Successful response", useReturnTypeSchema = true)
    @Operation(summary = "Retrieve complete application details", description = "An unknown application returns 404.")
    public ApiResponse<ApplicationResponse> get(@Parameter(example = "DHARA-MP-2026-000001") @PathVariable String id) {
        return ApiResponse.ok("Application.", applications.get(id));
    }

    @GetMapping("/{id}/history")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404", description = "Requested application or demonstration actor not found",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Successful response", useReturnTypeSchema = true)
    @Operation(summary = "Retrieve chronological activity history", description = "An unknown application returns 404.")
    public ApiResponse<List<ApplicationHistoryResponse>> history(
            @Parameter(example = "DHARA-MP-2026-000001") @PathVariable String id) {
        return ApiResponse.ok("Application history.", applications.history(id));
    }

    @PostMapping
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404", description = "Requested application or demonstration actor not found",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @ResponseStatus(HttpStatus.CREATED)
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "201", description = "Application created", useReturnTypeSchema = true)
    @io.swagger.v3.oas.annotations.parameters.RequestBody(content = @Content(
            schema = @Schema(implementation = ApplicationRequest.class),
            examples = @ExampleObject(name = "Mhow link road", value = """
                    {"jurisdictionId":9,"details":{"projectName":"Mhow Link Road (Demo)","projectType":"HIGHWAY",
                    "khasraNo":"DEMO-MHOW-190","piaName":"Bharat Infrastructure Demo Ltd.",
                    "piaContact":"mhow.desk@example.com","proposedLandArea":25,"areaUnit":"HECTARES"}}
                    """)))
    @Operation(summary = "Create a draft or submit the existing application form",
            description = "Use submit=true for atomic creation and submission. Example: Highway proposal in Mhow (jurisdiction 9). Invalid fields return 400.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "1")
    public ApiResponse<ApplicationResponse> create(@Valid @RequestBody ApplicationRequest request,
                                                  @RequestParam(defaultValue = "false") boolean submit) {
        return ApiResponse.ok("Application created.", applications.create(request, submit));
    }

    @PutMapping("/{id}")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "409", description = "Draft state or version conflict",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404", description = "Requested application or demonstration actor not found",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Successful response", useReturnTypeSchema = true)
    @Operation(summary = "Replace draft fields", description = "Requires the draft version. A stale version or submitted case returns 409.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "1")
    public ApiResponse<ApplicationResponse> update(@PathVariable @Positive long id,
                                                   @Valid @RequestBody ApplicationRequest request) {
        return ApiResponse.ok("Draft updated.", applications.update(id, request));
    }

    @PostMapping("/{id}/submit")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "409", description = "Draft state or version conflict",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404", description = "Requested application or demonstration actor not found",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Successful response", useReturnTypeSchema = true)
    @Operation(summary = "Submit and assign a case reference",
            description = "Incomplete applications return 400. Duplicate submission returns 409.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "1")
    public ApiResponse<ApplicationResponse> submit(@PathVariable @Positive long id) {
        return ApiResponse.ok("Application submitted.", applications.submit(id));
    }
}
