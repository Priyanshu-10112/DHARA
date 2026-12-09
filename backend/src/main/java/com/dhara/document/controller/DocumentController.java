package com.dhara.document.controller;

import com.dhara.application.service.ApplicationService;
import com.dhara.common.dto.ApiError;
import com.dhara.common.dto.ApiResponse;
import com.dhara.document.dto.DocumentRequests;
import com.dhara.document.dto.DocumentRequirementResponse;
import com.dhara.document.dto.DocumentResponse;
import com.dhara.document.entity.DocumentStatus;
import com.dhara.document.service.DocumentRequirementService;
import com.dhara.document.service.DocumentService;
import com.dhara.document.service.DocumentService.StoredDocument;
import com.dhara.user.context.DemoUserContext;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Tag(name = "Documents and evidence", description = """
        Unauthenticated demonstration files and fictional bundled evidence. Upload static PDF, PNG or JPEG
        using multipart/form-data. The default file limit is 10 MB. Status belongs to the current
        version and can be pending verification, verified or rejected.
        """)
@io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404", description = "Application, document, version or stored file not found",
        content = @Content(schema = @Schema(implementation = ApiError.class)))
public class DocumentController {
    private final DocumentService documents;
    private final ApplicationService applications;
    private final DocumentRequirementService requirements;

    public DocumentController(DocumentService documents, ApplicationService applications,
                              DocumentRequirementService requirements) {
        this.documents = documents;
        this.applications = applications;
        this.requirements = requirements;
    }

    @GetMapping("/document-types")
    @Operation(summary = "List supported document categories")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Active categories", useReturnTypeSchema = true)
    public ApiResponse<List<DocumentResponse.Type>> types() {
        return ApiResponse.ok("Document categories.", documents.types());
    }

    @GetMapping("/applications/{id}/documents")
    @Operation(summary = "List case documents by category, workflow stage or current status")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Case documents", useReturnTypeSchema = true)
    public ApiResponse<List<DocumentResponse>> list(@PathVariable String id,
            @RequestParam(required = false) String category, @RequestParam(required = false) String stage,
            @RequestParam(required = false) DocumentStatus status) {
        return ApiResponse.ok("Case documents.", documents.list(id, category, stage, status));
    }

    @GetMapping("/applications/{id}/documents/requirements")
    @Operation(summary = "Get mandatory current-stage evidence and its verification state")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Stage requirements", useReturnTypeSchema = true)
    public ApiResponse<List<DocumentRequirementResponse>> requirements(@PathVariable String id) {
        var app = applications.get(id);
        if (app.workflowStatus() == null) {
            return ApiResponse.ok("Stage evidence requirements.", List.of());
        }
        return ApiResponse.ok("Stage evidence requirements.", requirements.forStage(app.id(), app.stageKey()));
    }

    @GetMapping("/documents/{id}")
    @Operation(summary = "Get document metadata and the decision for its current version")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Document metadata", useReturnTypeSchema = true)
    public ApiResponse<DocumentResponse> get(@PathVariable @Positive long id) {
        return ApiResponse.ok("Document metadata.", documents.get(id));
    }

    @PostMapping(value = "/applications/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @DocumentMutationDocumentation
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "201", description = "Uploaded version", useReturnTypeSchema = true)
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "413", description = "File size limit exceeded",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @io.swagger.v3.oas.annotations.parameters.RequestBody(required = true, content = @Content(
            mediaType = MediaType.MULTIPART_FORM_DATA_VALUE, schema = @Schema(implementation = DocumentRequests.Upload.class)))
    @Operation(summary = "Upload case evidence",
            description = "Multipart example: file=@report.pdf, documentTypeCode=DETAILED_PROJECT_REPORT, workflowStageCode=project_initiation, title=Project report.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "1")
    public ApiResponse<DocumentResponse> upload(@PathVariable String id, @Valid @ModelAttribute DocumentRequests.Upload request) {
        return ApiResponse.ok("Document uploaded.", documents.upload(id, request));
    }

    @PostMapping(value = "/documents/{id}/versions", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @DocumentMutationDocumentation
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "201", description = "New version", useReturnTypeSchema = true)
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "413", description = "File size limit exceeded",
            content = @Content(schema = @Schema(implementation = ApiError.class)))
    @io.swagger.v3.oas.annotations.parameters.RequestBody(required = true, content = @Content(
            mediaType = MediaType.MULTIPART_FORM_DATA_VALUE, schema = @Schema(implementation = DocumentRequests.NewVersion.class)))
    @Operation(summary = "Upload a replacement version and request fresh verification",
            description = "Multipart example: file=@revised.pdf, expectedVersionId=12, remarks=Revised project scope.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "1")
    public ApiResponse<DocumentResponse> addVersion(@PathVariable @Positive long id,
                                                    @Valid @ModelAttribute DocumentRequests.NewVersion request) {
        return ApiResponse.ok("New document version uploaded.", documents.uploadVersion(id, request));
    }

    @GetMapping("/documents/{id}/versions")
    @Operation(summary = "List all versions of a logical document")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Version history", useReturnTypeSchema = true)
    public ApiResponse<List<DocumentResponse.Version>> versions(@PathVariable @Positive long id) {
        return ApiResponse.ok("Document versions.", documents.versions(id));
    }

    @GetMapping("/documents/{id}/history")
    @Operation(summary = "List append-only verification decisions")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Verification history", useReturnTypeSchema = true)
    public ApiResponse<List<DocumentResponse.Decision>> history(@PathVariable @Positive long id) {
        return ApiResponse.ok("Document verification decisions.", documents.history(id));
    }

    @PostMapping("/documents/{id}/verify")
    @DocumentMutationDocumentation
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Verified version", useReturnTypeSchema = true)
    @Operation(summary = "Verify the expected current version", description = "Example body: {\"expectedVersionId\":12,\"remarks\":\"Reviewed fictional evidence.\"}.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "7")
    public ApiResponse<DocumentResponse> verify(@PathVariable @Positive long id,
                                                 @Valid @RequestBody DocumentRequests.Decision request) {
        return ApiResponse.ok("Document verified.", documents.decide(id, request, DocumentStatus.VERIFIED));
    }

    @PostMapping("/documents/{id}/reject")
    @DocumentMutationDocumentation
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Rejected version", useReturnTypeSchema = true)
    @Operation(summary = "Reject the expected current version with required remarks")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "7")
    public ApiResponse<DocumentResponse> reject(@PathVariable @Positive long id,
                                                 @Valid @RequestBody DocumentRequests.Decision request) {
        return ApiResponse.ok("Document rejected.", documents.decide(id, request, DocumentStatus.REJECTED));
    }

    @GetMapping("/documents/{id}/preview")
    @Operation(summary = "Stream validated PDF or image content inline")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Inline file content", useReturnTypeSchema = true)
    public ResponseEntity<Resource> preview(@PathVariable @Positive long id) {
        return stream(documents.file(id, null), true);
    }

    @GetMapping("/documents/{id}/download")
    @Operation(summary = "Stream the current version as an attachment")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "File attachment", useReturnTypeSchema = true)
    public ResponseEntity<Resource> download(@PathVariable @Positive long id) {
        return stream(documents.file(id, null), false);
    }

    @GetMapping("/documents/{id}/versions/{versionId}/download")
    @Operation(summary = "Stream a specific historical version as an attachment")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Historical file attachment", useReturnTypeSchema = true)
    public ResponseEntity<Resource> downloadVersion(@PathVariable @Positive long id, @PathVariable @Positive long versionId) {
        return stream(documents.file(id, versionId), false);
    }

    private ResponseEntity<Resource> stream(StoredDocument file, boolean inline) {
        var disposition = (inline ? ContentDisposition.inline() : ContentDisposition.attachment())
                .filename(file.filename(), StandardCharsets.UTF_8).build();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(file.contentType())).contentLength(file.size())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; object-src 'none'; script-src 'none'")
                .cacheControl(CacheControl.noStore())
                .body(file.content());
    }
}
