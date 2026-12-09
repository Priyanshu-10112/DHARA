package com.dhara.workflow.controller;

import com.dhara.common.dto.ApiError;
import com.dhara.common.dto.ApiResponse;
import com.dhara.user.context.DemoUserContext;
import com.dhara.workflow.dto.WorkflowRequests.*;
import com.dhara.workflow.dto.WorkflowResponse;
import com.dhara.workflow.dto.WorkflowResponse.*;
import com.dhara.workflow.service.WorkflowService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Tag(name = "Acquisition workflow", description = "Fictional demonstration workflow. Gate verification and INR deposits are simulated.")
@io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404", description = "Application, workflow, actor or gate not found",
        content = @Content(schema = @Schema(implementation = ApiError.class)))
public class WorkflowController {
    private final WorkflowService workflows;

    public WorkflowController(WorkflowService workflows) {
        this.workflows = workflows;
    }

    @GetMapping("/workflow/stages")
    @Operation(summary = "List the eleven demonstration stage definitions in workflow order")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Stage definitions", useReturnTypeSchema = true)
    public ApiResponse<List<Stage>> definitions() {
        return ApiResponse.ok("Workflow stage definitions.", workflows.definitions());
    }

    @GetMapping("/applications/{id}/workflow")
    @Operation(summary = "Get the current workflow, stage records, gates, deposit and available business actions")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Workflow snapshot", useReturnTypeSchema = true)
    public ApiResponse<WorkflowResponse> get(@Parameter(example = "DHARA-MP-2026-000001") @PathVariable String id) {
        return ApiResponse.ok("Application workflow.", workflows.get(id));
    }

    @GetMapping("/applications/{id}/workflow/stages")
    @Operation(summary = "Get the application's ordered stage records")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Stage records", useReturnTypeSchema = true)
    public ApiResponse<List<StageRecord>> stages(@PathVariable String id) {
        return ApiResponse.ok("Workflow stage records.", workflows.get(id).stages());
    }

    @GetMapping("/applications/{id}/gates")
    @Operation(summary = "Get compliance gates and their simulated verification checklists")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Compliance gates", useReturnTypeSchema = true)
    public ApiResponse<List<Gate>> gates(@PathVariable String id) {
        return ApiResponse.ok("Application compliance gates.", workflows.get(id).gates());
    }

    @GetMapping("/applications/{id}/deposits")
    @Operation(summary = "Get simulated acquisition-cost deposit totals and outstanding INR amount")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Deposit requirements", useReturnTypeSchema = true)
    public ApiResponse<List<Deposit>> deposits(@PathVariable String id) {
        return ApiResponse.ok("Application deposits.", List.of(workflows.get(id).deposit()));
    }

    @GetMapping("/applications/{id}/workflow/history")
    @Operation(summary = "Get append-only workflow history and recorded demonstration actors")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Workflow history", useReturnTypeSchema = true)
    public ApiResponse<List<History>> history(@PathVariable String id) {
        return ApiResponse.ok("Workflow history.", workflows.history(id));
    }

    @PostMapping("/applications/{id}/advance")
    @WorkflowActionDocumentation
    @Operation(summary = "Approve the current stage and advance by one step, or complete the final stage",
            description = "Requires the current workflow version. Pending prerequisites, stale versions and closed workflows return HTTP 409.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "2")
    public ApiResponse<WorkflowResponse> advance(@PathVariable String id, @Valid @RequestBody Advance request) {
        return ApiResponse.ok("Workflow advanced.", workflows.advance(id, request));
    }

    @PostMapping("/applications/{id}/reject")
    @WorkflowActionDocumentation
    @Operation(summary = "Reject an active workflow with remarks and retain all history")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "2")
    public ApiResponse<WorkflowResponse> reject(@PathVariable String id, @Valid @RequestBody Reject request) {
        return ApiResponse.ok("Workflow rejected.", workflows.reject(id, request));
    }

    @PostMapping("/applications/{id}/deposit")
    @WorkflowActionDocumentation
    @Operation(summary = "Record a partial or full simulated INR deposit",
            description = "Requires a unique simulation reference and current workflow version. No funds are transferred.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "1")
    public ApiResponse<WorkflowResponse> deposit(@PathVariable String id, @Valid @RequestBody RecordDeposit request) {
        return ApiResponse.ok("Simulated deposit recorded.", workflows.recordDeposit(id, request));
    }

    @PostMapping("/applications/{id}/gates/{code}/satisfy")
    @WorkflowActionDocumentation
    @Operation(summary = "Clear an eligible gate using explicit simulated verification",
            description = "The officer attests to the fictional checklist. Real evidence is outside this demonstration.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "2")
    public ApiResponse<WorkflowResponse> clear(@PathVariable String id, @Parameter(example = "s19_2") @PathVariable String code,
                                               @Valid @RequestBody ClearGate request) {
        return ApiResponse.ok("Demonstration gate cleared.", workflows.clearGate(id, code, request));
    }
}
