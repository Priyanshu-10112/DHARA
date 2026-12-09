package com.dhara.grievance.controller;

import com.dhara.common.dto.ApiResponse;
import com.dhara.grievance.dto.GrievanceDto.*;
import com.dhara.grievance.service.GrievanceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
@Tag(name="Grievance register",description="Fictional records only. Writes use X-Demo-User-Id and an expected version on updates. Invalid fields return 400, unknown records 404, and stale versions or invalid transitions 409. The selected actor is a demonstration convention.")
public class GrievanceController {
    private final GrievanceService service;

    public GrievanceController(GrievanceService service) { this.service=service; }

    @GetMapping("/grievance-categories")
    public ApiResponse<List<Map<String,Object>>> categories() { return ok(service.categories()); }

    @GetMapping("/grievance-officers")
    public ApiResponse<List<Map<String,Object>>> officers() { return ok(service.officers()); }

    @PostMapping("/grievances")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary="Register a general grievance or formal acquisition objection",
      description="Example: applicationReference=DHARA-MP-2026-000001, categoryCode=LAND_MEASUREMENT_DISPUTE, type=GENERAL_GRIEVANCE, title and description plus requestedResolution. Formal objections require an effective published notice with a deadline. Late objections are retained for review.")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> register(@Valid @RequestBody Registration request) { return ok(service.register(request)); }

    @GetMapping("/grievances/{id}")
    public ApiResponse<Map<String,Object>> get(@PathVariable String id) { return ok(service.details(id)); }

    @GetMapping("/grievances/my")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> mine(@Valid @ParameterObject Filter filter) { return ok(service.list(filter,"MY",null)); }

    @GetMapping("/grievances/assigned-to-me")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> assigned(@Valid @ParameterObject Filter filter) { return ok(service.list(filter,"ASSIGNED",null)); }

    @GetMapping("/grievances/overdue")
    @Operation(summary="List open grievances past an outstanding demonstration deadline")
    public ApiResponse<Map<String,Object>> overdue(@Valid @ParameterObject Filter filter) { return ok(service.list(filter,"OVERDUE",null)); }

    @GetMapping("/applications/{application}/grievances")
    public ApiResponse<Map<String,Object>> caseList(@PathVariable String application,@Valid @ParameterObject Filter filter) {
        return ok(service.list(filter,"CASE",application));
    }

    @GetMapping("/applications/{application}/grievances/summary")
    public ApiResponse<Map<String,Object>> summary(@PathVariable String application) { return ok(service.summary(application)); }

    @GetMapping("/applications/{application}/grievances/eligible-notices")
    public ApiResponse<List<Map<String,Object>>> noticeOptions(@PathVariable String application) { return ok(service.eligibleNotices(application)); }

    @PostMapping("/grievances/{id}/acknowledge")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> acknowledge(@PathVariable String id,@Valid @RequestBody Action request) {
        return ok(service.act(id,request,"ACKNOWLEDGED"));
    }

    @PostMapping("/grievances/{id}/assign")
    @Operation(summary="Assign an unassigned grievance", description="Supply version, officerId, remarks and optionally a priority.")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> assign(@PathVariable String id,@Valid @RequestBody Assignment request) {
        return ok(service.assign(id,request,false));
    }

    @PostMapping("/grievances/{id}/reassign")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> reassign(@PathVariable String id,@Valid @RequestBody Assignment request) {
        return ok(service.assign(id,request,true));
    }

    @PostMapping("/grievances/{id}/start-review")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> review(@PathVariable String id,@Valid @RequestBody Action request) {
        return ok(service.act(id,request,"REVIEW_STARTED"));
    }

    @PostMapping("/grievances/{id}/request-information")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> requestInformation(@PathVariable String id,@Valid @RequestBody Action request) {
        return ok(service.act(id,request,"INFORMATION_REQUESTED"));
    }

    @GetMapping("/grievances/{id}/documents")
    public ApiResponse<List<Map<String,Object>>> documents(@PathVariable String id) { return ok(service.documents(id)); }

    @PostMapping(value="/grievances/{id}/documents",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary="Upload PDF, PNG or JPEG evidence", description="Multipart example: file=@fictional.pdf, version=0.")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> upload(@PathVariable String id,@RequestParam @PositiveOrZero long version,
                                                   @RequestPart("file") MultipartFile file) {
        return ok(service.upload(id,version,file));
    }

    @PostMapping("/grievances/{id}/documents/link")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> link(@PathVariable String id,@Valid @RequestBody DocumentLink request) {
        return ok(service.linkDocument(id,request));
    }

    @GetMapping("/grievances/{id}/documents/{evidence}/preview")
    public ResponseEntity<Resource> preview(@PathVariable String id,@PathVariable @Positive long evidence) { return file(id,evidence,true); }

    @GetMapping("/grievances/{id}/documents/{evidence}/download")
    public ResponseEntity<Resource> download(@PathVariable String id,@PathVariable @Positive long evidence) { return file(id,evidence,false); }

    @GetMapping("/grievances/{id}/hearings")
    public ApiResponse<List<Map<String,Object>>> hearings(@PathVariable String id) { return ok(service.hearings(id)); }

    @PostMapping("/grievances/{id}/hearings")
    @Operation(summary="Schedule a hearing",description="Supply date (YYYY-MM-DD), time (HH:mm), location, purpose and the grievance version. Dates use Asia/Kolkata.")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> schedule(@PathVariable String id,@Valid @RequestBody Hearing request) {
        return ok(service.schedule(id,request));
    }

    @PostMapping("/grievance-hearings/{id}/reschedule")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> reschedule(@PathVariable @Positive long id,@Valid @RequestBody Hearing request) {
        return ok(service.reschedule(id,request));
    }

    @PostMapping("/grievance-hearings/{id}/complete")
    @Operation(summary="Record hearing findings on or after the scheduled day",description="Supply the expected grievance version, outcome and remarks.")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> complete(@PathVariable @Positive long id,@Valid @RequestBody HearingDecision request) {
        return ok(service.hearingDecision(id,request,true));
    }

    @PostMapping("/grievance-hearings/{id}/cancel")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> cancel(@PathVariable @Positive long id,@Valid @RequestBody HearingDecision request) {
        return ok(service.hearingDecision(id,request,false));
    }

    @GetMapping("/grievances/{id}/responses")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<List<Map<String,Object>>> responses(@PathVariable String id) { return ok(service.responses(id)); }

    @PostMapping("/grievances/{id}/responses")
    @Operation(summary="Record a response or internal note",description="Example: version=2, text=The requested fictional measurement is attached, internal=false.")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> respond(@PathVariable String id,@Valid @RequestBody Response request) {
        return ok(service.respond(id,request));
    }

    @PostMapping("/grievances/{id}/resolve")
    @Operation(summary="Record a reasoned resolution for the current review cycle",description="Supply version, outcome, findings, decision and optional correctiveAction. A formal objection requires a completed hearing, except for a recorded complainant withdrawal.")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> resolve(@PathVariable String id,@Valid @RequestBody Resolution request) {
        return ok(service.resolve(id,request,false));
    }

    @PostMapping("/grievances/{id}/reject")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> reject(@PathVariable String id,@Valid @RequestBody Resolution request) {
        return ok(service.resolve(id,request,true));
    }

    @PostMapping("/grievances/{id}/reopen")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> reopen(@PathVariable String id,@Valid @RequestBody Action request) {
        return ok(service.act(id,request,"REOPENED"));
    }

    @PostMapping("/grievances/{id}/close")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> close(@PathVariable String id,@Valid @RequestBody Action request) {
        return ok(service.act(id,request,"CLOSED"));
    }

    @PostMapping("/grievances/{id}/escalate")
    @Operation(summary="Escalate an overdue open grievance",description="Supply version, officerId, remarks and optional priority. One escalation to the same officer per review cycle.")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true)
    public ApiResponse<Map<String,Object>> escalate(@PathVariable String id,@Valid @RequestBody Assignment request) {
        return ok(service.escalate(id,request));
    }

    @GetMapping("/grievances/{id}/escalations")
    public ApiResponse<List<Map<String,Object>>> escalations(@PathVariable String id) { return ok(service.escalations(id)); }

    @GetMapping("/grievances/{id}/history")
    public ApiResponse<List<Map<String,Object>>> history(@PathVariable String id) { return ok(service.history(id)); }

    @GetMapping("/public/grievances/track/{reference}")
    @Operation(summary="Track a demonstration reference",description="Returns only the reference, lifecycle status, submitted_at and updated_at.")
    public ApiResponse<Map<String,Object>> track(@PathVariable String reference) { return ok(service.track(reference)); }

    private ResponseEntity<Resource> file(String id,long evidence,boolean inline) {
        var file=service.evidence(id,evidence);
        var disposition=inline?ContentDisposition.inline():ContentDisposition.attachment();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(file.contentType())).cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION,disposition.filename(file.filename(),StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options","nosniff").body(file.content());
    }

    private <T> ApiResponse<T> ok(T data) { return ApiResponse.ok("DHARA demonstration grievance register.",data); }
}
