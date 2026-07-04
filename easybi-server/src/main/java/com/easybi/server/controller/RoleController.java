package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.server.dto.RoleCreateRequest;
import com.easybi.server.dto.RoleResponse;
import com.easybi.server.dto.RoleUpdateRequest;
import com.easybi.server.security.RequirePermission;
import com.easybi.server.service.RoleAdminService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/roles")
@RequirePermission(Permissions.ROLE_MANAGE)
public class RoleController {

    private final RoleAdminService roleAdminService;

    public RoleController(RoleAdminService roleAdminService) {
        this.roleAdminService = roleAdminService;
    }

    @GetMapping("/permission-options")
    public R<List<String>> permissionOptions() {
        return R.ok(roleAdminService.listPermissionOptions());
    }

    @GetMapping
    public R<List<RoleResponse>> list() {
        return R.ok(roleAdminService.list());
    }

    @GetMapping("/{id}")
    public R<RoleResponse> get(@PathVariable("id") String id) {
        return R.ok(roleAdminService.get(id));
    }

    @PostMapping
    public R<RoleResponse> create(@Valid @RequestBody RoleCreateRequest request) {
        return R.ok(roleAdminService.create(request));
    }

    @PatchMapping("/{id}")
    public R<RoleResponse> update(@PathVariable("id") String id,
                                  @Valid @RequestBody RoleUpdateRequest request) {
        return R.ok(roleAdminService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public R<Void> delete(@PathVariable("id") String id) {
        roleAdminService.delete(id);
        return R.ok(null);
    }
}
