package com.dhara.rehabilitation.controller;

import com.dhara.common.dto.ApiResponse;
import com.dhara.compensation.controller.CompensationController;
import com.dhara.compensation.dto.FinancialRequests.Review;
import com.dhara.compensation.service.*;
import com.dhara.rehabilitation.dto.RehabilitationRequests.*;
import com.dhara.rehabilitation.service.RehabilitationService;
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
@Tag(name="Simulated rehabilitation",description="Fictional assessments, entitlements and deliveries. Updates use X-Demo-User-Id and expected versions. Monetary and non-monetary deliveries are tracked separately.")
public class RehabilitationController {
    private final RehabilitationService service;
    private final FinancialContext context;
    private final FinancialReports reports;

    public RehabilitationController(RehabilitationService service,FinancialContext context,FinancialReports reports) {
        this.service=service;
        this.context=context;
        this.reports=reports;
    }

    @GetMapping("/applications/{application}/affected-families")
    public ApiResponse<List<Map<String,Object>>> families(@PathVariable String application,
            @RequestParam(defaultValue="0") @Min(0) @Max(100000) int page,@RequestParam(defaultValue="100") @Min(1) @Max(100) int size) {
        return ok(service.families(context.application(application),page,size));
    }

    @PostMapping("/applications/{application}/affected-families")
    public ApiResponse<Map<String,Object>> register(@PathVariable String application,@Valid @RequestBody Family request) {
        return ok(service.register(application,request));
    }

    @GetMapping("/applications/{application}/affected-families/my")
    public ApiResponse<List<Map<String,Object>>> mine(@PathVariable String application) { return ok(service.mine(context.application(application))); }

    @GetMapping("/affected-families/{family}")
    public ApiResponse<Map<String,Object>> family(@PathVariable @Positive long family) { return ok(service.family(family)); }

    @PostMapping("/affected-families/{family}/assess")
    @Operation(summary="Record a fictional family eligibility assessment",description="Example: {version:0,eligibility:'ELIGIBLE',remarks:'Synthetic household assessment.'}")
    public ApiResponse<Map<String,Object>> assess(@PathVariable @Positive long family,@Valid @RequestBody Assessment request) {
        return ok(service.assess(family,request));
    }

    @GetMapping("/rehabilitation/schemes")
    public ApiResponse<List<Map<String,Object>>> schemes() { return ok(service.schemes()); }

    @GetMapping("/affected-families/{family}/entitlements")
    public ApiResponse<List<Map<String,Object>>> entitlements(@PathVariable @Positive long family) { return ok(service.entitlements(family)); }

    @PostMapping("/affected-families/{family}/entitlements")
    public ApiResponse<Map<String,Object>> assign(@PathVariable @Positive long family,@Valid @RequestBody Entitlement request) {
        return ok(service.assign(family,request));
    }

    @PostMapping("/rehabilitation/entitlements/{entitlement}/approve")
    public ApiResponse<Map<String,Object>> approve(@PathVariable @Positive long entitlement,@Valid @RequestBody Review request) {
        return ok(service.decision(entitlement,request,true));
    }

    @PostMapping("/rehabilitation/entitlements/{entitlement}/reject")
    public ApiResponse<Map<String,Object>> reject(@PathVariable @Positive long entitlement,@Valid @RequestBody Review request) {
        return ok(service.decision(entitlement,request,false));
    }

    @GetMapping("/rehabilitation/entitlements/{entitlement}/deliveries")
    public ApiResponse<List<Map<String,Object>>> deliveries(@PathVariable @Positive long entitlement) { return ok(service.deliveries(entitlement)); }

    @PostMapping("/rehabilitation/entitlements/{entitlement}/deliveries")
    @Operation(summary="Record a full or partial simulated delivery",
            description="Example: {version:1,idempotencyKey:'opening-transport',quantity:1}. Use amount for monetary benefits and an application evidence version if applicable.")
    public ApiResponse<Map<String,Object>> deliver(@PathVariable @Positive long entitlement,@Valid @RequestBody Delivery request) {
        return ok(service.deliver(entitlement,request));
    }

    @GetMapping("/applications/{application}/rehabilitation/summary")
    public ApiResponse<Map<String,Object>> summary(@PathVariable String application) { return ok(service.summary(context.application(application))); }

    @GetMapping(value="/rehabilitation/entitlements/{entitlement}/statement",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> statement(@PathVariable @Positive long entitlement) {
        var row=service.entitlement(entitlement);
        return CompensationController.pdf(reports.render(integer(row,"application_id"),"rehabilitation-entitlement-"+entitlement+".pdf",
                "Rehabilitation entitlement statement",value(row,"status"),List.of(row)),false);
    }

    @GetMapping(value="/applications/{application}/rehabilitation/report",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> report(@PathVariable String application) {
        long app=context.application(application);
        var rows=new ArrayList<Map<String,Object>>();
        rows.add(service.summary(app));
        for (var family:service.families(app,0,100)) rows.addAll(service.entitlements(integer(family,"id")));
        return CompensationController.pdf(reports.render(app,"rehabilitation-implementation.pdf",
                "Rehabilitation implementation report","Simulation",rows),true);
    }

    private <T> ApiResponse<T> ok(T data) { return ApiResponse.ok("DHARA demonstration rehabilitation.",data); }
}
