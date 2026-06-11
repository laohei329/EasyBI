package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.server.dto.AclSubjectsResponse;
import com.easybi.server.dto.ResourcePermissionRequest;
import com.easybi.server.dto.ResourcePermissionResponse;
import com.easybi.common.exception.BizException;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.AclDirectoryService;
import com.easybi.server.service.ResourcePermissionService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/permissions")
public class PermissionController {

    private final ResourcePermissionService permissionService;
    private final AclDirectoryService aclDirectoryService;
    private final PermissionChecker permissionChecker;

    public PermissionController(ResourcePermissionService permissionService,
                                AclDirectoryService aclDirectoryService,
                                PermissionChecker permissionChecker) {
        this.permissionService = permissionService;
        this.aclDirectoryService = aclDirectoryService;
        this.permissionChecker = permissionChecker;
    }

    @GetMapping("/subjects")
    public R<AclSubjectsResponse> listSubjects() {
        requireAnyResourceAclManage();
        return R.ok(aclDirectoryService.listSubjects());
    }

    @GetMapping
    public R<List<ResourcePermissionResponse>> list(
            @RequestParam String resourceType,
            @RequestParam String resourceId) {
        requireAclManage(resourceType);
        return R.ok(permissionService.list(resourceType, resourceId));
    }

    @PostMapping
    public R<ResourcePermissionResponse> grant(@Valid @RequestBody ResourcePermissionRequest request) {
        requireAclManage(request.resourceType());
        return R.ok(permissionService.grant(request));
    }

    @DeleteMapping("/{id}")
    public R<Void> revoke(@PathVariable String id) {
        var perm = permissionService.requireInCurrentTenant(id);
        requireAclManage(perm.getResourceType());
        permissionService.revoke(perm);
        return R.ok(null);
    }

    /** 按资源类型要求对应 manage 权限；dashboard 为默认。 */
    private void requireAclManage(String resourceType) {
        String type = resourceType != null ? resourceType.trim().toLowerCase() : "";
        switch (type) {
            case "dataset" -> permissionChecker.requirePermission(Permissions.DATASET_MANAGE);
            case "datasource" -> permissionChecker.requirePermission(Permissions.DATASOURCE_MANAGE);
            default -> permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        }
    }

    private void requireAnyResourceAclManage() {
        if (permissionChecker.hasPermission(Permissions.DASHBOARD_MANAGE)
                || permissionChecker.hasPermission(Permissions.DATASET_MANAGE)
                || permissionChecker.hasPermission(Permissions.DATASOURCE_MANAGE)) {
            return;
        }
        throw new BizException(403, "Forbidden");
    }
}
