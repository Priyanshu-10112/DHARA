package com.dhara.user.controller;

import com.dhara.common.dto.ApiError;
import com.dhara.common.dto.ApiResponse;
import com.dhara.user.context.DemoUserContext;
import com.dhara.user.dto.UserResponse;
import com.dhara.user.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Positive;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class UserController {
    private final UserService users;
    private final DemoUserContext demoUser;

    public UserController(UserService users, DemoUserContext demoUser) {
        this.users = users;
        this.demoUser = demoUser;
    }

    @GetMapping
    @Operation(summary = "List active demonstration users", responses = {
            @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200",
                    description = "Successful response", useReturnTypeSchema = true),
            @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400",
                    description = "Unsupported role code", content = @Content(schema = @Schema(implementation = ApiError.class)))
    })
    public ApiResponse<List<UserResponse>> list(
            @Parameter(description = "Exact frontend role code. Omit to list all active users.", example = "lao")
            @RequestParam(required = false) String role) {
        return ApiResponse.ok("Demonstration users.", users.list(role));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get an active demonstration user", responses = {
            @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200",
                    description = "Successful response", useReturnTypeSchema = true),
            @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400",
                    description = "Invalid user ID", content = @Content(schema = @Schema(implementation = ApiError.class))),
            @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404",
                    description = "User missing or inactive", content = @Content(schema = @Schema(implementation = ApiError.class)))
    })
    public ApiResponse<UserResponse> get(@Parameter(example = "2") @PathVariable @Positive long id) {
        return ApiResponse.ok("Demonstration user.", users.findActive(id));
    }

    @GetMapping("/me")
    @Operation(summary = "Resolve the selected demonstration user",
            description = "The caller supplies an actor ID for simulation. This header provides no authentication or authorization.",
            parameters = @Parameter(in = ParameterIn.HEADER, name = DemoUserContext.HEADER, required = true,
                    description = "Positive numeric ID from GET /api/users", example = "2",
                    schema = @Schema(type = "integer", format = "int64")),
            responses = {
                @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200",
                        description = "Successful response", useReturnTypeSchema = true),
                @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "400",
                        description = "Missing or invalid demonstration user ID",
                        content = @Content(schema = @Schema(implementation = ApiError.class))),
                @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "404",
                        description = "User missing or inactive", content = @Content(schema = @Schema(implementation = ApiError.class)))
            })
    public ApiResponse<UserResponse> me() {
        return ApiResponse.ok("Selected demonstration user.", demoUser.requireUser());
    }
}
