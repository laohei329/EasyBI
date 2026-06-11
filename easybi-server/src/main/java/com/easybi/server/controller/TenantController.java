package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.server.dto.TenantCreateRequest;
import com.easybi.server.dto.TenantCreateResponse;
import com.easybi.server.dto.TenantResponse;
import com.easybi.server.dto.TenantUpdateRequest;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.TenantService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/tenants")
public class TenantController {

    private final TenantService tenantService;
    private final PermissionChecker permissionChecker;

    public TenantController(TenantService tenantService, PermissionChecker permissionChecker) {
        this.tenantService = tenantService;
        this.permissionChecker = permissionChecker;
    }

    @GetMapping
    public R<List<TenantResponse>> list() {
        permissionChecker.requirePermission(Permissions.PLATFORM_MANAGE);
        return R.ok(tenantService.listAll());
    }

    @GetMapping("/current")
    public R<TenantResponse> current() {
        return R.ok(tenantService.getCurrent());
    }

    @GetMapping("/{id}")
    public R<TenantResponse> get(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.PLATFORM_MANAGE);
        return R.ok(tenantService.getById(id));
    }

    @PostMapping
    public R<TenantCreateResponse> create(@Valid @RequestBody TenantCreateRequest request) {
        permissionChecker.requirePermission(Permissions.PLATFORM_MANAGE);
        return R.ok(tenantService.create(request));
    }

    @PatchMapping("/{id}")
    public R<TenantResponse> update(@PathVariable("id") String id,
                                    @Valid @RequestBody TenantUpdateRequest request) {
        permissionChecker.requirePermission(Permissions.PLATFORM_MANAGE);
        return R.ok(tenantService.update(id, request));
    }
}
