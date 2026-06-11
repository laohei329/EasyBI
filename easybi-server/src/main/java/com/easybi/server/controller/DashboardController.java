package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.server.dto.*;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.dashboard.DashboardCrudService;
import com.easybi.server.service.dashboard.DashboardPublishService;
import com.easybi.server.service.dashboard.DashboardTrashService;
import com.easybi.server.service.dashboard.DashboardVersionService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/dashboards")
public class DashboardController {

    private final DashboardCrudService crudService;
    private final DashboardPublishService publishService;
    private final DashboardTrashService trashService;
    private final DashboardVersionService versionService;
    private final PermissionChecker permissionChecker;

    public DashboardController(DashboardCrudService crudService,
                               DashboardPublishService publishService,
                               DashboardTrashService trashService,
                               DashboardVersionService versionService,
                               PermissionChecker permissionChecker) {
        this.crudService = crudService;
        this.publishService = publishService;
        this.trashService = trashService;
        this.versionService = versionService;
        this.permissionChecker = permissionChecker;
    }

    @GetMapping
    public R<List<DashboardSummary>> list() {
        permissionChecker.requirePermission(Permissions.DASHBOARD_VIEW);
        return R.ok(crudService.list());
    }

    @GetMapping("/trash")
    public R<List<DashboardTrashSummary>> listTrash() {
        return R.ok(trashService.listTrash());
    }

    @GetMapping("/{id}")
    public R<DashboardDetailResponse> get(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_VIEW);
        return R.ok(crudService.get(id));
    }

    @PostMapping
    public R<VersionResponse> create(@Valid @RequestBody DashboardCreateRequest request) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        return R.ok(crudService.create(request));
    }

    @PutMapping("/{id}")
    public R<VersionResponse> save(@PathVariable("id") String id, @Valid @RequestBody DashboardSaveRequest request) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        return R.ok(crudService.save(id, request));
    }

    @PatchMapping("/{id}/layout")
    public R<VersionResponse> patchLayout(
            @PathVariable("id") String id,
            @Valid @RequestBody DashboardLayoutPatchRequest request) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        return R.ok(crudService.patchLayout(id, request));
    }

    @PostMapping("/{id}/publish")
    public R<PublishResponse> publish(
            @PathVariable("id") String id,
            @Valid @RequestBody(required = false) PublishRequest request) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        return R.ok(publishService.publish(id, request));
    }

    @PostMapping("/{id}/publish-token/rotate")
    public R<PublishResponse> rotatePublishToken(
            @PathVariable("id") String id,
            @Valid @RequestBody(required = false) PublishRequest request) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        return R.ok(publishService.rotatePublishToken(id, request));
    }

    @PostMapping("/{id}/unpublish")
    public R<VersionResponse> unpublish(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        return R.ok(publishService.unpublish(id));
    }

    @DeleteMapping("/{id}")
    public R<Void> delete(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        crudService.delete(id);
        return R.ok(null);
    }

    @PostMapping("/{id}/restore")
    public R<VersionResponse> restore(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        return R.ok(trashService.restore(id));
    }

    @DeleteMapping("/{id}/purge")
    public R<Void> purge(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        trashService.purge(id);
        return R.ok(null);
    }

    @GetMapping("/{id}/versions")
    public R<List<DashboardVersionSummary>> versions(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        return R.ok(versionService.listVersions(id));
    }

    @PostMapping("/{id}/versions/{version}/rollback")
    public R<VersionResponse> rollback(
            @PathVariable("id") String id,
            @PathVariable int version) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        return R.ok(versionService.rollback(id, version));
    }
}
