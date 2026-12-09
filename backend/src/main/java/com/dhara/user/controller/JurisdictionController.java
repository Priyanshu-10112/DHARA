package com.dhara.user.controller;

import com.dhara.common.dto.ApiError;
import com.dhara.common.dto.ApiResponse;
import com.dhara.user.dto.JurisdictionResponse;
import com.dhara.user.service.JurisdictionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Positive;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/jurisdictions")
public class JurisdictionController {
    private final JurisdictionService jurisdictions;

    public JurisdictionController(JurisdictionService jurisdictions) {
        this.jurisdictions = jurisdictions;
    }

    @GetMapping
    @Operation(summary = "List demonstration jurisdictions",
            description = "The flat list uses parentId links from country down to village.")
    public ApiResponse<List<JurisdictionResponse>> list() {
        return ApiResponse.ok("Demonstration jurisdictions.", jurisdictions.list());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a jurisdiction", responses = {
            @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200",
                    description = "Successful response", useReturnTypeSchema = true),
            @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400",
                    description = "Invalid jurisdiction ID", content = @Content(schema = @Schema(implementation = ApiError.class))),
            @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404",
                    description = "Jurisdiction not found", content = @Content(schema = @Schema(implementation = ApiError.class)))
    })
    public ApiResponse<JurisdictionResponse> get(@Parameter(example = "9") @PathVariable @Positive long id) {
        return ApiResponse.ok("Demonstration jurisdiction.", jurisdictions.find(id));
    }
}
