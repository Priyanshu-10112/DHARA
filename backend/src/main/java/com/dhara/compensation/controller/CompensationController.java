package com.dhara.compensation.controller;

import com.dhara.common.dto.ApiResponse;
import com.dhara.compensation.dto.FinancialRequests.*;
import com.dhara.compensation.dto.FinancialRequests.Process;
import com.dhara.compensation.service.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import static com.dhara.compensation.service.FinancialContext.*;

@RestController
@RequestMapping("/api")
@Tag(name="Simulated compensation",description="All values and payments are fictional INR records. Writes use X-Demo-User-Id. Stale versions, illegal transitions, held allocations and balance conflicts return 409. Amounts use two decimal places and HALF_UP.")
public class CompensationController {
    private final CompensationService service;
    private final FinancialContext context;
    private final FinancialReports reports;

    public CompensationController(CompensationService service,FinancialContext context,FinancialReports reports) {
        this.service=service;
        this.context=context;
        this.reports=reports;
    }

    @GetMapping("/valuation-rates")
    public ApiResponse<List<Map<String,Object>>> rates() { return ok(service.rates()); }

    @GetMapping("/compensation-rules")
    public ApiResponse<List<Map<String,Object>>> rules() { return ok(service.rules()); }

    @GetMapping("/applications/{application}/valuations")
    public ApiResponse<List<Map<String,Object>>> valuations(@PathVariable String application,@RequestParam(defaultValue="false") boolean history) {
        return ok(service.valuations(context.application(application),history));
    }

    @GetMapping("/valuations/{id}")
    public ApiResponse<Map<String,Object>> valuation(@PathVariable @Positive long id) { return ok(service.valuation(id)); }

    @PostMapping("/applications/{application}/valuations/calculate")
    @Operation(summary="Calculate missing valuations or create an immutable corrected revision",
            description="Example: {ruleId:1,effectiveDate:'2026-12-09'}. To correct a valuation supply replaceValuationId, version and remarks.")
    public ApiResponse<List<Map<String,Object>>> calculateValuations(@PathVariable String application,@Valid @RequestBody Calculate request) {
        return ok(service.calculateValuations(application,request));
    }

    @PostMapping("/valuations/{id}/verify")
    public ApiResponse<Map<String,Object>> verify(@PathVariable @Positive long id,@Valid @RequestBody Review request) {
        return ok(service.reviewValuation(id,request,true));
    }

    @PostMapping("/valuations/{id}/reject")
    public ApiResponse<Map<String,Object>> rejectValuation(@PathVariable @Positive long id,@Valid @RequestBody Review request) {
        return ok(service.reviewValuation(id,request,false));
    }

    @GetMapping("/valuations/{id}/assets")
    public ApiResponse<List<Map<String,Object>>> assets(@PathVariable @Positive long id) { return ok(service.assets(id)); }

    @PostMapping("/valuations/{id}/assets")
    public ApiResponse<Map<String,Object>> asset(@PathVariable @Positive long id,@Valid @RequestBody Asset request) {
        return ok(service.addAsset(id,request));
    }

    @PostMapping("/applications/{application}/compensation/calculate")
    @Operation(summary="Preview the deterministic per-parcel breakdown without writing financial records")
    public ApiResponse<List<Map<String,Object>>> calculation(@PathVariable String application) {
        return ok(service.calculation(context.application(application)));
    }

    @GetMapping("/applications/{application}/compensation/summary")
    public ApiResponse<Map<String,Object>> summary(@PathVariable String application) { return ok(service.summary(context.application(application))); }

    @GetMapping("/applications/{application}/compensation/grievances")
    public ApiResponse<List<Map<String,Object>>> grievances(@PathVariable String application) {
        return ok(service.relatedGrievances(context.application(application)));
    }

    @GetMapping("/applications/{application}/compensation/history")
    public ApiResponse<List<Map<String,Object>>> history(@PathVariable String application,
            @RequestParam(defaultValue="0") @Min(0) @Max(100000) int page,@RequestParam(defaultValue="25") @Min(1) @Max(100) int size) {
        return ok(service.history(context.application(application),page,size));
    }

    @GetMapping("/applications/{application}/awards")
    public ApiResponse<List<Map<String,Object>>> awards(@PathVariable String application) {
        return ok(service.awards(context.application(application)));
    }

    @PostMapping("/applications/{application}/awards/generate")
    public ApiResponse<Map<String,Object>> generate(@PathVariable String application,@Valid @RequestBody Award request) {
        return ok(service.generate(application,request));
    }

    @GetMapping("/awards/{id}")
    public ApiResponse<Map<String,Object>> award(@PathVariable @Positive long id) {
        return ok(Map.of("award",service.award(id),"items",service.awardItems(id)));
    }

    @PostMapping("/awards/{id}/submit-review")
    public ApiResponse<Map<String,Object>> submit(@PathVariable @Positive long id,@Valid @RequestBody Review request) {
        return ok(service.awardDecision(id,request,"SUBMITTED"));
    }

    @PostMapping("/awards/{id}/approve")
    public ApiResponse<Map<String,Object>> approve(@PathVariable @Positive long id,@Valid @RequestBody Review request) {
        return ok(service.awardDecision(id,request,"APPROVED"));
    }

    @PostMapping("/awards/{id}/reject")
    public ApiResponse<Map<String,Object>> reject(@PathVariable @Positive long id,@Valid @RequestBody Review request) {
        return ok(service.awardDecision(id,request,"REJECTED"));
    }

    @PostMapping("/awards/{id}/revise")
    public ApiResponse<Map<String,Object>> revise(@PathVariable @Positive long id,@Valid @RequestBody Review request) {
        return ok(service.revise(id,request));
    }

    @GetMapping(value="/awards/{id}/preview",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> preview(@PathVariable @Positive long id) { return pdf(reports.stored("AWARD",id,null),true); }

    @GetMapping(value="/awards/{id}/download",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> download(@PathVariable @Positive long id,@RequestParam(required=false) @PositiveOrZero Long revision) {
        return pdf(reports.stored("AWARD",id,revision),false);
    }

    @GetMapping("/awards/{id}/beneficiaries")
    public ApiResponse<List<Map<String,Object>>> beneficiaries(@PathVariable @Positive long id) { return ok(service.beneficiaries(id)); }

    @GetMapping("/compensation/beneficiaries/{id}")
    public ApiResponse<Map<String,Object>> beneficiary(@PathVariable @Positive long id) { return ok(service.beneficiary(id)); }

    @GetMapping("/compensation/beneficiaries/my")
    public ApiResponse<List<Map<String,Object>>> mine() { return ok(service.mine()); }

    @PostMapping("/compensation/beneficiaries/{id}/hold")
    public ApiResponse<Map<String,Object>> hold(@PathVariable @Positive long id,@Valid @RequestBody Hold request) {
        return ok(service.hold(id,request,true));
    }

    @PostMapping("/compensation/beneficiaries/{id}/release-hold")
    public ApiResponse<Map<String,Object>> release(@PathVariable @Positive long id,@Valid @RequestBody Hold request) {
        return ok(service.hold(id,request,false));
    }

    @GetMapping("/compensation/beneficiaries/{id}/payments")
    public ApiResponse<List<Map<String,Object>>> payments(@PathVariable @Positive long id) { return ok(service.payments(id)); }

    @GetMapping("/applications/{application}/compensation/payments")
    public ApiResponse<List<Map<String,Object>>> casePayments(@PathVariable String application) {
        return ok(service.casePayments(context.application(application)));
    }

    @PostMapping("/compensation/beneficiaries/{id}/payments")
    @Operation(summary="Initiate a simulated payment with balance reservation",
            description="Example: {amount:1250.25,method:'DEMO_TREASURY_TRANSFER',idempotencyKey:'unique-attempt'}. Repeating the same key and payload returns the original record.")
    public ApiResponse<Map<String,Object>> initiate(@PathVariable @Positive long id,@Valid @RequestBody Payment request) {
        return ok(service.initiate(id,request));
    }

    @PostMapping("/compensation/payments/{id}/process")
    @Operation(summary="Record SUCCESS, FAILED or CANCELLED for a pending simulation")
    public ApiResponse<Map<String,Object>> process(@PathVariable @Positive long id,@Valid @RequestBody Process request) {
        return ok(service.process(id,request));
    }

    @PostMapping("/compensation/payments/{id}/retry")
    public ApiResponse<Map<String,Object>> retry(@PathVariable @Positive long id,@Valid @RequestBody Retry request) {
        return ok(service.retry(id,request));
    }

    @GetMapping(value="/compensation/payments/{id}/receipt",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> receipt(@PathVariable @Positive long id) { return pdf(reports.stored("RECEIPT",id,null),false); }

    @GetMapping(value="/valuations/{id}/report",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> valuationReport(@PathVariable @Positive long id) {
        var row=service.valuation(id);
        return pdf(reports.render(integer(row,"application_id"),"valuation-"+id+".pdf","Land valuation report",value(row,"status"),
                List.of(row)),true);
    }

    @GetMapping(value="/valuations/{id}/assets/report",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> assetsReport(@PathVariable @Positive long id) {
        var row=service.valuation(id);
        var rows=new ArrayList<>(service.assets(id));
        rows.addFirst(Map.of("khasra_number",row.get("khasra_number"),"ulpin",row.get("ulpin"),"rule_version",row.get("rule_version")));
        return pdf(reports.render(integer(row,"application_id"),"asset-valuation-"+id+".pdf","Asset valuation summary",value(row,"status"),rows),true);
    }

    @GetMapping(value="/applications/{application}/compensation/calculation-statement",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> calculationReport(@PathVariable String application) {
        long app=context.application(application);
        return pdf(reports.render(app,"compensation-calculation.pdf","Compensation calculation statement","Simulation",service.calculation(app)),true);
    }

    @GetMapping(value="/compensation/beneficiaries/{id}/statement",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> statement(@PathVariable @Positive long id) {
        var row=service.beneficiary(id);
        return pdf(reports.render(integer(row,"application_id"),"beneficiary-allocation-"+id+".pdf",
                "Beneficiary allocation statement",value(row,"award_status"),List.of(row)),false);
    }

    public static ResponseEntity<Resource> pdf(FinancialReports.File file,boolean inline) {
        var disposition=inline?ContentDisposition.inline():ContentDisposition.attachment();
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION,disposition.filename(file.filename()).build().toString())
                .header("X-Content-Type-Options","nosniff").body(file.resource());
    }

    private <T> ApiResponse<T> ok(T data) { return ApiResponse.ok("DHARA demonstration compensation.",data); }
}
