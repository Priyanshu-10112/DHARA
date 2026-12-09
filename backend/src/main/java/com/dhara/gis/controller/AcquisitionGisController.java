package com.dhara.gis.controller;

import com.dhara.common.dto.ApiResponse;
import com.dhara.gis.dto.GisDto.*;
import com.dhara.gis.service.SpatialAnalysisService;
import com.dhara.user.context.DemoUserContext;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/applications/{id}/gis")
@Tag(name = "Acquisition GIS", description = """
        Synthetic demonstration boundaries in WGS84, longitude first. Polygon and MultiPolygon are supported.
        Geography areas include square metres, hectares and acres. Mutations use the demo actor header.
        Invalid files and geometry return 400, missing data 404, stale versions 409, and oversized imports 413.
        """)
public class AcquisitionGisController {
    private final SpatialAnalysisService spatial;

    public AcquisitionGisController(SpatialAnalysisService spatial) {
        this.spatial = spatial;
    }

    @GetMapping("/boundary")
    @Operation(summary = "Read the current case boundary and version")
    public ApiResponse<Boundary> boundary(@PathVariable String id) {
        return ApiResponse.ok("Acquisition boundary.",spatial.boundary(id).properties());
    }

    @GetMapping(value = "/boundary/geojson", produces = "application/geo+json")
    @Operation(summary = "Read the boundary as a WGS84 GeoJSON FeatureCollection")
    public ResponseEntity<FeatureCollection> boundaryGeometry(@PathVariable String id,
            @RequestParam(defaultValue = "false") boolean download) {
        var response = ResponseEntity.ok();
        if (download) response.header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"dhara-demo-boundary.geojson\"");
        return response.body(new FeatureCollection(List.of(spatial.boundary(id))));
    }

    @PostMapping("/boundary")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a pending boundary from GeoJSON")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "9")
    public ApiResponse<Boundary> create(@PathVariable String id, @Valid @RequestBody BoundaryRequest request) {
        return ApiResponse.ok("Boundary created.",spatial.save(id,request,false));
    }

    @PutMapping("/boundary")
    @Operation(summary = "Replace the current geometry by creating a new pending boundary version")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "9")
    public ApiResponse<Boundary> replace(@PathVariable String id, @Valid @RequestBody BoundaryRequest request) {
        return ApiResponse.ok("Boundary replaced.",spatial.save(id,request,true));
    }

    @GetMapping("/parcels")
    @Operation(summary = "List affected parcels and their calculated acquisition areas")
    public ApiResponse<List<Parcel>> parcels(@PathVariable String id) {
        return ApiResponse.ok("Affected parcels.",spatial.affected(id,false).stream().map(Feature::properties).toList());
    }

    @GetMapping(value = "/parcels/geojson", produces = "application/geo+json")
    @Operation(summary = "Map affected parcels and optionally nearby parcels as GeoJSON")
    public FeatureCollection parcelGeometry(@PathVariable String id, @RequestParam(defaultValue = "false") boolean nearby) {
        return new FeatureCollection(spatial.affected(id,nearby));
    }

    @GetMapping("/summary")
    @Operation(summary = "Compare proposed, boundary, summed intersection and unique affected area")
    public ApiResponse<Summary> summary(@PathVariable String id) {
        return ApiResponse.ok("GIS summary.",spatial.summary(id));
    }

    @GetMapping("/overlaps")
    @Operation(summary = "Find positive-area cadastral and cross-application overlaps")
    public ApiResponse<List<Overlap>> overlaps(@PathVariable String id) {
        return ApiResponse.ok("Spatial overlap warnings.",spatial.overlaps(id));
    }

    @PostMapping("/analyze")
    @Operation(summary = "Recalculate affected parcels on the current pending boundary")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "9")
    public ApiResponse<Boundary> analyze(@PathVariable String id, @Valid @RequestBody Review request) {
        return ApiResponse.ok("Affected parcels recalculated.",spatial.analyze(id,request));
    }

    @PostMapping(value = "/import/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Preview a KML, KMZ, or GeoJSON boundary without persisting it",
            description = "Multipart example: file=@corridor.kmz. Maximum input is 4 MB. Archives must contain exactly one KML.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "9")
    public ApiResponse<ImportPreview> preview(@PathVariable String id, @RequestPart("file") MultipartFile file) {
        return ApiResponse.ok("Boundary import preview.",spatial.preview(id,file));
    }

    @PostMapping(value = "/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Validate and commit the previewed file as a new pending version",
            description = "Multipart example: file=@corridor.kml, name=Revised corridor, expectedVersion=1. Supply the current version when replacing.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "9")
    public ApiResponse<Boundary> importFile(@PathVariable String id, @RequestPart("file") MultipartFile file,
            @RequestParam @NotBlank @Size(max = 150) String name,
            @RequestParam(required = false) @Positive Integer expectedVersion) {
        return ApiResponse.ok("Boundary imported.",spatial.importFile(id,name,expectedVersion,file));
    }

    @PostMapping("/verify")
    @Operation(summary = "Verify the current synthetic boundary version and affected records",
            description = "Example: {\"expectedVersion\":1,\"remarks\":\"Reviewed the fictional spatial and ownership data.\"}.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "9")
    public ApiResponse<Boundary> verify(@PathVariable String id, @Valid @RequestBody Review request) {
        return ApiResponse.ok("Demonstration GIS verified.",spatial.decide(id,request,Status.VERIFIED));
    }

    @PostMapping("/reject")
    @Operation(summary = "Reject the current boundary version with remarks")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "9")
    public ApiResponse<Boundary> reject(@PathVariable String id, @Valid @RequestBody Review request) {
        return ApiResponse.ok("Demonstration GIS rejected.",spatial.decide(id,request,Status.REJECTED));
    }

    @GetMapping("/history")
    @Operation(summary = "Read the case's immutable GIS verification history")
    public ApiResponse<List<Verification>> history(@PathVariable String id) {
        return ApiResponse.ok("GIS verification history.",spatial.history(id));
    }
}
