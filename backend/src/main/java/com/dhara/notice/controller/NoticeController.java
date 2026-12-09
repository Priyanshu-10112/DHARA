package com.dhara.notice.controller;

import com.dhara.common.dto.ApiResponse;
import com.dhara.notice.dto.NoticeDto.*;
import com.dhara.notice.service.NoticeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import java.util.Map;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Tag(name="Notice register",description="Internal demonstration notices and publication records. No legal effect. Writes identify the selected actor through X-Demo-User-Id. Stale or invalid transitions return 409.")
public class NoticeController {
    private final NoticeService notices;

    public NoticeController(NoticeService notices) {
        this.notices=notices;
    }

    @GetMapping("/notice-types")
    public ApiResponse<List<Map<String,Object>>> types() { return read(notices.types()); }

    @GetMapping("/notice-templates")
    public ApiResponse<List<Map<String,Object>>> templates() { return read(notices.templates()); }

    @GetMapping("/applications/{application}/notices")
    public ApiResponse<List<Map<String,Object>>> list(@PathVariable String application) { return read(notices.list(application)); }

    @GetMapping("/notices/{id}")
    public ApiResponse<Map<String,Object>> get(@PathVariable @Positive long id) { return read(notices.get(id)); }

    @PostMapping("/applications/{application}/notices")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary="Create an English draft with supplied title and content")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true,example="1")
    public ApiResponse<Map<String,Object>> create(@PathVariable String application,@Valid @RequestBody Draft draft) {
        return read(notices.create(application,draft,false));
    }

    @PostMapping("/applications/{application}/notices/generate")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary="Generate a draft and PDF from the latest English template",
            description="Example request: {\"typeCode\":\"PRELIMINARY_ACQUISITION_NOTIFICATION\"}.")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true,example="1")
    public ApiResponse<Map<String,Object>> generate(@PathVariable String application,@Valid @RequestBody Draft draft) {
        return read(notices.create(application,draft,true));
    }

    @PutMapping("/notices/{id}")
    @Operation(summary="Revise a draft or rejected notice, or start a separately reviewed replacement for a published notice")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true,example="3")
    public ApiResponse<Map<String,Object>> revise(@PathVariable @Positive long id,@Valid @RequestBody Revision request) {
        return read(notices.revise(id,request));
    }

    @PostMapping("/notices/{id}/submit-review")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true,example="3")
    public ApiResponse<Map<String,Object>> submit(@PathVariable @Positive long id,@Valid @RequestBody Decision request) {
        return read(notices.decide(id,request,"SUBMITTED"));
    }

    @PostMapping("/notices/{id}/approve")
    @Operation(summary="Approve the pending version",description="Example: {\"expectedVersion\":1,\"revision\":1,\"remarks\":\"Reviewed simulation content.\"}.")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true,example="3")
    public ApiResponse<Map<String,Object>> approve(@PathVariable @Positive long id,@Valid @RequestBody Decision request) {
        return read(notices.decide(id,request,"APPROVED"));
    }

    @PostMapping("/notices/{id}/reject")
    @Operation(summary="Reject a pending version with required remarks")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true,example="3")
    public ApiResponse<Map<String,Object>> reject(@PathVariable @Positive long id,@Valid @RequestBody Decision request) {
        return read(notices.decide(id,request,"REJECTED"));
    }

    @PostMapping("/notices/{id}/publish")
    @Operation(summary="Record simulated publication of the approved version",
            description="Supply expectedVersion, revision and channels. For preliminary notification use DEMO_GAZETTE, DHARA_PUBLIC_PORTAL and DEMO_NEWSPAPER_RECORD. Dates are interpreted in Asia/Kolkata.")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true,example="3")
    public ApiResponse<Map<String,Object>> publish(@PathVariable @Positive long id,@Valid @RequestBody Publish request) {
        return read(notices.publish(id,request));
    }

    @PostMapping("/notices/{id}/withdraw")
    @Operation(summary="Withdraw a simulated publication with required remarks")
    @Parameter(name="X-Demo-User-Id",in=ParameterIn.HEADER,required=true,example="3")
    public ApiResponse<Map<String,Object>> withdraw(@PathVariable @Positive long id,@Valid @RequestBody Decision request) {
        return read(notices.decide(id,request,"WITHDRAWN"));
    }

    @GetMapping("/notices/{id}/publications")
    public ApiResponse<List<Map<String,Object>>> publications(@PathVariable @Positive long id) { return read(notices.publications(id)); }

    @GetMapping("/notices/{id}/versions")
    public ApiResponse<List<Map<String,Object>>> versions(@PathVariable @Positive long id) { return read(notices.versions(id)); }

    @GetMapping("/notices/{id}/history")
    public ApiResponse<List<Map<String,Object>>> history(@PathVariable @Positive long id) { return read(notices.history(id)); }

    @GetMapping("/notices/{id}/associations")
    public ApiResponse<Map<String,Object>> associations(@PathVariable @Positive long id) { return read(notices.associations(id)); }

    @GetMapping(value="/notices/{id}/preview",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> preview(@PathVariable @Positive long id) { return file(id,null,true); }

    @GetMapping(value="/notices/{id}/download",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> download(@PathVariable @Positive long id) { return file(id,null,false); }

    @GetMapping(value="/notices/{id}/versions/{version}/download",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> historical(@PathVariable @Positive long id,@PathVariable @Positive int version) {
        return file(id,version,false);
    }

    @GetMapping("/public/notices")
    @Operation(summary="Find effective simulated public portal notices",
            description="Search by project, notice or case. Filter by typeCode, district, state, from, to and deadlineStatus. Supports page, size and newest/oldest.")
    public ApiResponse<Map<String,Object>> publicList(@Valid @org.springdoc.core.annotations.ParameterObject Filter filter) {
        return read(notices.publicList(filter));
    }

    @GetMapping("/public/notices/{reference}")
    public ApiResponse<Map<String,Object>> publicDetail(@PathVariable String reference) { return read(notices.publicNotice(reference)); }

    @GetMapping(value="/public/notices/{reference}/preview",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> publicPreview(@PathVariable String reference) { return publicFile(reference,true); }

    @GetMapping(value="/public/notices/{reference}/download",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> publicDownload(@PathVariable String reference) { return publicFile(reference,false); }

    @GetMapping("/applications/{application}/notices/deadlines")
    public ApiResponse<Map<String,Object>> deadlines(@PathVariable String application) { return read(notices.upcoming(application)); }

    @GetMapping("/notices/upcoming-deadlines")
    public ApiResponse<Map<String,Object>> upcoming() { return read(notices.upcoming(null)); }

    private ResponseEntity<Resource> publicFile(String reference,boolean inline) {
        return file(((Number)notices.publicNotice(reference).get("id")).longValue(),null,inline);
    }

    private ResponseEntity<Resource> file(long id,Integer version,boolean inline) {
        var disposition=inline?ContentDisposition.inline():ContentDisposition.attachment();
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,disposition.filename("dhara-demo-notice-"+id+".pdf").build().toString())
                .cacheControl(CacheControl.noStore()).body(notices.file(id,version));
    }

    private <T> ApiResponse<T> read(T data) { return ApiResponse.ok("Demonstration notice register.",data); }
}
