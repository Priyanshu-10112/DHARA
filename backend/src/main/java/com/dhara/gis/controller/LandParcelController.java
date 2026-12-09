package com.dhara.gis.controller;

import com.dhara.common.dto.ApiResponse;
import com.dhara.gis.dto.GisDto.*;
import com.dhara.gis.service.LandParcelService;
import com.dhara.user.context.DemoUserContext;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/land-parcels")
@Tag(name = "Land parcels", description = "Fictional land records. All ULPIN-like identifiers carry the DEMO prefix.")
public class LandParcelController {
    private final LandParcelService parcels;

    public LandParcelController(LandParcelService parcels) {
        this.parcels = parcels;
    }

    @GetMapping
    @Operation(summary = "List parcels by jurisdiction or WGS84 bounding box")
    public ApiResponse<List<Parcel>> list(@RequestParam(required = false) @Positive Long jurisdictionId,
            @RequestParam(required = false) @Size(max = 120) String bbox,
            @RequestParam(defaultValue = "0") @PositiveOrZero long afterId,
            @RequestParam(defaultValue = "200") @Min(1) @Max(500) int limit) {
        return ApiResponse.ok("Land parcels.", parcels.list(jurisdictionId,bbox,null,null,afterId,limit).stream()
                .map(Feature::properties).toList());
    }

    @GetMapping(value = "/geojson", produces = "application/geo+json")
    @Operation(summary = "Get parcel polygons as an EPSG:4326 FeatureCollection, longitude first",
            description = "Bounding-box example: 75.55,22.84,75.59,22.88. Ownership is a separate endpoint.")
    public FeatureCollection geojson(@RequestParam(required = false) @Positive Long jurisdictionId,
            @RequestParam(required = false) @Size(max = 120) String bbox,
            @RequestParam(defaultValue = "0") @PositiveOrZero long afterId,
            @RequestParam(defaultValue = "500") @Min(1) @Max(500) int limit) {
        return new FeatureCollection(parcels.list(jurisdictionId,bbox,null,null,afterId,limit));
    }

    @GetMapping("/search")
    @Operation(summary = "Find a Khasra number or a synthetic ULPIN with geometry",
            description = "Examples: khasraNumber=116/1 or ulpin=DEMO-MP-DEP-0016. Khasra searches can match multiple jurisdictions.")
    public ApiResponse<FeatureCollection> search(@RequestParam(required = false) @Size(max = 64) String khasraNumber,
            @RequestParam(required = false) @Size(max = 64) String ulpin,
            @RequestParam(required = false) @Positive Long jurisdictionId) {
        if ((khasraNumber == null || khasraNumber.isBlank()) && (ulpin == null || ulpin.isBlank())) {
            throw new com.dhara.common.exception.InvalidRequestException("Enter a Khasra number or synthetic ULPIN.");
        }
        return ApiResponse.ok("Matching parcels.",new FeatureCollection(parcels.list(jurisdictionId,null,khasraNumber,ulpin,0,100)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get land parcel details")
    public ApiResponse<Parcel> get(@PathVariable @Positive long id) {
        return ApiResponse.ok("Land parcel.",parcels.get(id).properties());
    }

    @GetMapping("/{id}/owners")
    @Operation(summary = "Get fictional landowners and ownership shares for a parcel")
    public ApiResponse<List<Owner>> owners(@PathVariable @Positive long id) {
        return ApiResponse.ok("Parcel ownership.",parcels.owners(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a fictional land parcel with WGS84 geometry and ownership shares",
            description = "The ULPIN must start with DEMO-. Shares must sum to 100. Duplicate identifiers return 409.")
    @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true, example = "9")
    public ApiResponse<Parcel> create(@Valid @RequestBody CreateParcel request) {
        return ApiResponse.ok("Land parcel created.",parcels.create(request));
    }
}
