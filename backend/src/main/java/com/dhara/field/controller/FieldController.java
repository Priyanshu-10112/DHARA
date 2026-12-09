package com.dhara.field.controller;

import com.dhara.common.dto.ApiResponse;
import com.dhara.compensation.service.FinancialContext;
import com.dhara.field.dto.FieldRequests.*;
import com.dhara.field.service.*;
import com.fasterxml.jackson.databind.JsonNode;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import static com.dhara.compensation.service.FinancialContext.*;

@RestController
@RequestMapping("/api")
@Tag(name="Demonstration field operations",description="Internal fictional records. Writes identify an actor through X-Demo-User-Id. Send the current version on updates. Invalid input returns 400, unknown records 404, and stale or conflicting updates 409.")
public class FieldController {
    private final FieldService field;
    private final FieldProgressService progress;
    private final PossessionService possession;
    private final FieldReports reports;
    private final FinancialContext context;

    public FieldController(FieldService field,FieldProgressService progress,PossessionService possession,FieldReports reports,FinancialContext context) {
        this.field=field; this.progress=progress; this.possession=possession; this.reports=reports; this.context=context;
    }

    @GetMapping("/field-task-types")
    public ApiResponse<List<Map<String,Object>>> types() { return ok(field.types()); }
    @GetMapping("/field-officers")
    public ApiResponse<List<Map<String,Object>>> officers() { return ok(field.officers()); }

    @GetMapping("/applications/{ref}/field-tasks")
    public ApiResponse<List<Map<String,Object>>> tasks(@PathVariable String ref,@RequestParam(required=false) String status,
            @RequestParam(required=false) String type,@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page,
            @RequestParam(defaultValue="50") @Min(1) @Max(100) int size) { return ok(field.tasks(ref,"CASE",status,type,page,size)); }

    @GetMapping("/field-tasks/assigned-to-me")
    public ApiResponse<List<Map<String,Object>>> mine(@RequestParam(required=false) String status,
            @RequestParam(required=false) String type,@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page,
            @RequestParam(defaultValue="50") @Min(1) @Max(100) int size) { return ok(field.tasks(null,"MINE",status,type,page,size)); }

    @GetMapping("/field-tasks/verification-queue")
    public ApiResponse<List<Map<String,Object>>> reviews(@RequestParam(required=false) String status,
            @RequestParam(required=false) String type,@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page,
            @RequestParam(defaultValue="50") @Min(1) @Max(100) int size) { return ok(field.tasks(null,"REVIEW",status,type,page,size)); }

    @PostMapping("/applications/{ref}/field-tasks")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Map<String,Object>> create(@PathVariable String ref,@Valid @RequestBody Task request) { return ok(field.create(ref,request)); }

    @GetMapping("/field-tasks/{id}")
    public ApiResponse<Map<String,Object>> task(@PathVariable @Positive long id) { return ok(field.task(id)); }
    @GetMapping("/field-tasks/{id}/assignments")
    public ApiResponse<List<Map<String,Object>>> assignments(@PathVariable @Positive long id) { return ok(field.assignments(id)); }

    @PostMapping("/field-tasks/{id}/{action:assign|reassign}")
    public ApiResponse<Map<String,Object>> assign(@PathVariable @Positive long id,@PathVariable String action,@Valid @RequestBody Assign request) {
        return ok(field.assign(id,request,"reassign".equals(action)));
    }
    @PostMapping("/field-tasks/{id}/progress")
    public ApiResponse<Map<String,Object>> progress(@PathVariable @Positive long id,@Valid @RequestBody Progress request) {
        return ok(field.progress(id,request));
    }
    @PostMapping("/field-tasks/{id}/{action:start|hold|reopen|submit|verify|reject|cancel}")
    @Operation(summary="Run a field task lifecycle action",description="Example: {version:1,remarks:'Reviewed fictional evidence'}. Verification needs supporting evidence and in-range verified parcel inspections.")
    public ApiResponse<Map<String,Object>> taskAction(@PathVariable @Positive long id,@PathVariable String action,@Valid @RequestBody Action request) {
        return ok(field.act(id,request,action));
    }

    @PostMapping("/field-tasks/{id}/inspections")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary="Create an inspection draft or corrected revision",description="Use longitude and latitude in EPSG:4326, capture timestamp if available, and a declared location source. Location alone does not prove a physical inspection.")
    public ApiResponse<Map<String,Object>> inspect(@PathVariable @Positive long id,@Valid @RequestBody Inspection request) {
        return ok(field.inspect(id,request));
    }

    @GetMapping("/field-tasks/{id}/inspections")
    public ApiResponse<List<Map<String,Object>>> inspections(@PathVariable @Positive long id) {
        field.task(id);
        return ok(field.submissions(id,null,"INSPECTION",false,null,null,0,100));
    }

    @GetMapping("/inspections/{id}")
    public ApiResponse<Map<String,Object>> inspection(@PathVariable @Positive long id) { return ok(field.submission(id,"INSPECTION")); }

    @PostMapping("/inspections/{id}/{action:submit|verify|reject}")
    public ApiResponse<Map<String,Object>> inspectionAction(@PathVariable @Positive long id,@PathVariable String action,@Valid @RequestBody Action request) {
        return ok(field.review(id,"INSPECTION",action,request));
    }

    @PostMapping("/field-tasks/{id}/daily-reports")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Map<String,Object>> daily(@PathVariable @Positive long id,@Valid @RequestBody Daily request) { return ok(field.daily(id,request)); }

    @GetMapping("/field-tasks/{id}/daily-reports")
    public ApiResponse<List<Map<String,Object>>> taskDaily(@PathVariable @Positive long id) {
        field.task(id);
        return ok(field.submissions(id,null,"DAILY",false,null,null,0,100));
    }

    @GetMapping("/applications/{ref}/daily-reports")
    public ApiResponse<List<Map<String,Object>>> dailyCase(@PathVariable String ref,@RequestParam(required=false) LocalDate from,
            @RequestParam(required=false) LocalDate to,@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page,
            @RequestParam(defaultValue="50") @Min(1) @Max(100) int size) { return ok(field.submissions(null,ref,"DAILY",false,from,to,page,size)); }

    @GetMapping("/daily-reports/my")
    public ApiResponse<List<Map<String,Object>>> dailyMine(@RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to,
            @RequestParam(defaultValue="0") @Min(0) @Max(100000) int page,@RequestParam(defaultValue="50") @Min(1) @Max(100) int size) {
        return ok(field.submissions(null,null,"DAILY",true,from,to,page,size));
    }

    @GetMapping("/daily-reports/{id}")
    public ApiResponse<Map<String,Object>> dailyGet(@PathVariable @Positive long id) { return ok(field.submission(id,"DAILY")); }

    @PostMapping("/daily-reports/{id}/{action:submit|verify|reject}")
    public ApiResponse<Map<String,Object>> dailyAction(@PathVariable @Positive long id,@PathVariable String action,@Valid @RequestBody Action request) {
        return ok(field.review(id,"DAILY",action,request));
    }

    @GetMapping("/{collection:inspections|daily-reports}/{id}/download")
    public ResponseEntity<Resource> submissionPdf(@PathVariable String collection,@PathVariable @Positive long id,
                                                   @RequestParam(required=false) @PositiveOrZero Long revision) {
        String kind=kind(collection);
        var row=field.submission(id,kind);
        row.put("evidence",field.evidence(integer(row,"task_id"),id));
        return file(reports.report(integer(row,"application_id"),kind,id,revision,kind.equals("DAILY")?"Daily progress report":"Field inspection report",row),false);
    }

    @GetMapping("/{collection:field-tasks|inspections|daily-reports|field-issues}/{id}/evidence")
    public ApiResponse<List<Map<String,Object>>> evidence(@PathVariable String collection,@PathVariable @Positive long id) {
        if (collection.equals("field-tasks")) {
            field.task(id);
            return ok(field.evidence(id,null));
        }
        if (collection.equals("field-issues")) {
            var issue=field.issue(id);
            if (issue.get("task_id")==null) return ok(List.of());
            return ok(field.evidence(integer(issue,"task_id"),null).stream().filter(row -> Objects.equals(row.get("issue_id"),id)).toList());
        }
        return ok(field.evidence(integer(field.submission(id,kind(collection)),"task_id"),id));
    }

    @PostMapping(value="/{collection:field-tasks|inspections|daily-reports|field-issues}/{id}/evidence",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary="Upload validated JPEG, PNG or PDF evidence",description="Multipart fields: file, category, caption, version. Optional longitude, latitude, capture time and location source are explicit metadata.")
    public ApiResponse<Map<String,Object>> upload(@PathVariable String collection,@PathVariable @Positive long id,
            @RequestParam @PositiveOrZero long version,@RequestPart("file") MultipartFile file,
            @RequestParam @NotBlank @Size(max=48) String category,@RequestParam @NotBlank @Size(max=400) String caption,
            @RequestParam(required=false) @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude,
            @RequestParam(required=false) @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
            @RequestParam(required=false) Source source,@RequestParam(required=false) OffsetDateTime capturedAt) {
        if ((latitude==null)!=(longitude==null) || (latitude!=null && source==null) || (latitude==null && (source!=null || capturedAt!=null))) {
            throw bad("Supply both coordinates and their source when recording evidence location.");
        }
        Point point=latitude==null?null:new Point(longitude,latitude,null,capturedAt,source);
        return ok(field.upload(id,kind(collection),version,file,category,caption,point));
    }

    @PostMapping("/{collection:field-tasks|inspections|daily-reports|field-issues}/{id}/evidence/link")
    public ApiResponse<Map<String,Object>> link(@PathVariable String collection,@PathVariable @Positive long id,@Valid @RequestBody EvidenceLink request) {
        return ok(field.link(id,kind(collection),request));
    }

    @GetMapping("/field-evidence/{id}/{mode:preview|download}")
    public ResponseEntity<Resource> evidenceFile(@PathVariable @Positive long id,@PathVariable String mode) {
        return file(field.file(id),"preview".equals(mode));
    }

    @PostMapping("/applications/{ref}/field-issues")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Map<String,Object>> createIssue(@PathVariable String ref,@Valid @RequestBody Issue request) { return ok(field.issue(ref,request)); }
    @GetMapping("/applications/{ref}/field-issues")
    public ApiResponse<List<Map<String,Object>>> issues(@PathVariable String ref,@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page,
            @RequestParam(defaultValue="50") @Min(1) @Max(100) int size) { return ok(field.issues(ref,false,page,size)); }
    @GetMapping("/field-issues/overdue")
    public ApiResponse<List<Map<String,Object>>> overdue(@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page,
            @RequestParam(defaultValue="50") @Min(1) @Max(100) int size) { return ok(field.issues(null,true,page,size)); }
    @GetMapping("/field-issues/{id}")
    public ApiResponse<Map<String,Object>> issue(@PathVariable @Positive long id) { return ok(field.issue(id)); }
    @PostMapping("/field-issues/{id}/assign")
    public ApiResponse<Map<String,Object>> assignIssue(@PathVariable @Positive long id,@Valid @RequestBody Assign request) { return ok(field.assignIssue(id,request)); }
    @PostMapping("/field-issues/{id}/{action:review|resolve|close}")
    public ApiResponse<Map<String,Object>> issueAction(@PathVariable @Positive long id,@PathVariable String action,@Valid @RequestBody Action request) {
        return ok(field.decideIssue(id,action,request));
    }
    @GetMapping("/field-issues/{id}/download")
    public ResponseEntity<Resource> issuePdf(@PathVariable @Positive long id) {
        var row=field.issue(id);
        return file(reports.report(integer(row,"application_id"),"ISSUE",id,null,"Field issue resolution report",row),false);
    }

    @GetMapping("/applications/{ref}/possession")
    public ApiResponse<List<Map<String,Object>>> possessions(@PathVariable String ref) { return ok(possession.possessions(context.application(ref))); }
    @GetMapping("/applications/{ref}/possession/eligibility")
    public ApiResponse<Map<String,Object>> eligibility(@PathVariable String ref) { return ok(possession.eligibility(context.application(ref))); }
    @PostMapping("/applications/{ref}/possession")
    @Operation(summary="Record eligible fictional possession",description="Send the affected parcel, exact area in square metres, document version, date and idempotency key. No external actions are performed.")
    public ApiResponse<Map<String,Object>> record(@PathVariable String ref,@Valid @RequestBody Possession request) { return ok(possession.record(ref,request)); }
    @GetMapping("/possession/{id}")
    public ApiResponse<Map<String,Object>> possession(@PathVariable @Positive long id) { return ok(possession.possession(id)); }
    @PostMapping("/possession/{id}/{action:verify|hold|cancel}")
    public ApiResponse<Map<String,Object>> possessionAction(@PathVariable @Positive long id,@PathVariable String action,@Valid @RequestBody Action request) {
        return ok(possession.decidePossession(id,request,action));
    }
    @GetMapping("/possession/{id}/download")
    public ResponseEntity<Resource> possessionPdf(@PathVariable @Positive long id) {
        var row=possession.possession(id);
        return file(reports.report(integer(row,"application_id"),"POSSESSION",id,null,"Simulated land possession report",row),false);
    }
    @PostMapping("/possession/{id}/handover")
    public ApiResponse<Map<String,Object>> handover(@PathVariable @Positive long id,@Valid @RequestBody Handover request) { return ok(possession.handover(id,request)); }
    @GetMapping("/applications/{ref}/handovers")
    public ApiResponse<List<Map<String,Object>>> handovers(@PathVariable String ref) { return ok(possession.handovers(context.application(ref))); }
    @GetMapping("/handovers/my")
    public ApiResponse<List<Map<String,Object>>> myHandovers() { return ok(possession.myHandovers()); }
    @PostMapping("/handovers/{id}/{action:confirm|cancel}")
    public ApiResponse<Map<String,Object>> confirm(@PathVariable @Positive long id,@PathVariable String action,@Valid @RequestBody Action request) {
        return ok(possession.confirm(id,request,"cancel".equals(action)));
    }
    @GetMapping("/handovers/{id}/download")
    public ResponseEntity<Resource> handoverPdf(@PathVariable @Positive long id) {
        var row=possession.handover(id);
        return file(reports.report(integer(row,"application_id"),"HANDOVER",id,null,"Simulated land handover report",row),false);
    }

    @GetMapping(value="/applications/{ref}/field-map",produces="application/geo+json")
    public JsonNode map(@PathVariable String ref) { return progress.map(context.application(ref)); }

    @GetMapping({"/applications/{ref}/field-summary","/applications/{ref}/field-progress"})
    public ApiResponse<Map<String,Object>> summary(@PathVariable String ref) { return ok(progress.progress(context.application(ref))); }

    @GetMapping("/applications/{ref}/field-history")
    public ApiResponse<List<Map<String,Object>>> history(@PathVariable String ref,@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page,
            @RequestParam(defaultValue="50") @Min(1) @Max(100) int size) { return ok(field.history(context.application(ref),page,size)); }

    @GetMapping("/applications/{ref}/field-progress/report")
    public ResponseEntity<Resource> progressPdf(@PathVariable String ref,@RequestParam(defaultValue="false") boolean boundary) {
        long app=context.application(ref);
        var row=progress.progress(app);
        return file(reports.report(app,boundary?"BOUNDARY_SURVEY":"LAND_SURVEY",app,null,
                boundary?"Boundary demarcation report":"Land survey progress report",row),false);
    }

    private String kind(String collection) {
        return switch (collection) {
            case "inspections" -> "INSPECTION";
            case "daily-reports" -> "DAILY";
            case "field-issues" -> "ISSUE";
            default -> "TASK";
        };
    }

    private ResponseEntity<Resource> file(FieldReports.File report,boolean inline) {
        var disposition=inline?ContentDisposition.inline():ContentDisposition.attachment();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.parseMediaType(report.mime()))
                .header(HttpHeaders.CONTENT_DISPOSITION,disposition.filename(report.filename(),StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options","nosniff").body(report.resource());
    }

    private <T> ApiResponse<T> ok(T data) { return ApiResponse.ok("DHARA demonstration field operations.",data); }
}
