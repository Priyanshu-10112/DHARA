package com.dhara.user.controller;

import com.dhara.common.dto.ApiResponse;
import com.dhara.user.dto.RoleResponse;
import com.dhara.user.service.RoleService;
import io.swagger.v3.oas.annotations.Operation;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class RoleController {
    private final RoleService roles;

    public RoleController(RoleService roles) {
        this.roles = roles;
    }

    @GetMapping("/api/roles")
    @Operation(summary = "List demonstration roles", description = "Role codes match the frontend role picker, for example lrb and lao.")
    public ApiResponse<List<RoleResponse>> list() {
        return ApiResponse.ok("Demonstration roles.", roles.list());
    }
}
