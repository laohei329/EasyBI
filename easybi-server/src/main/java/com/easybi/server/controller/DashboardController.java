package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.server.dto.*;
import com.easybi.server.security.RequirePermission;
import com.easybi.server.service.dashboard.DashboardCrudService;
import com.easybi.server.service.dashboard.DashboardPublishService;
import com.easybi.server.service.dashboard.DashboardTrashService;
import com.easybi.server.service.dashboard.DashboardVersionService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 仪表盘 CRUD / 发布 / 布局。
 * <p>方案 A：本类方法注解为全局 RBAC 最低进门（多为 {@code dashboard:view}）；
 * 资源级 edit/manage ACL 在 {@link com.easybi.server.service.dashboard.DashboardCrudService}
 * 等 Service 中强制（如 save → edit，publish/delete/restore/versions → manage）。
 */
@RestController
@RequestMapping("/api/v1/dashboards")
public class DashboardController {

    private final DashboardCrudService crudService;
    private final DashboardPublishService publishService;
    private final DashboardTrashService trashService;
    private final DashboardVersionService versionService;

    public DashboardController(DashboardCrudService crudService,
                               DashboardPublishService publishService,
                               DashboardTrashService trashService,
                               DashboardVersionService versionService) {
        this.crudService = crudService;
        this.publishService = publishService;
        this.trashService = trashService;
        this.versionService = versionService;
    }

    @GetMapping
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<List<DashboardSummary>> list() {
        return R.ok(crudService.list());
    }

    @GetMapping("/trash")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<List<DashboardTrashSummary>> listTrash() {
        return R.ok(trashService.listTrash());
    }

    @GetMapping("/{id}")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<DashboardDetailResponse> get(@PathVariable("id") String id) {
        return R.ok(crudService.get(id));
    }

    @PostMapping
    @RequirePermission(Permissions.DASHBOARD_MANAGE)
    public R<VersionResponse> create(@Valid @RequestBody DashboardCreateRequest request) {
        return R.ok(crudService.create(request));
    }

    @PutMapping("/{id}")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<VersionResponse> save(@PathVariable("id") String id, @Valid @RequestBody DashboardSaveRequest request) {
        return R.ok(crudService.save(id, request));
    }

    @PatchMapping("/{id}/layout")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<VersionResponse> patchLayout(
            @PathVariable("id") String id,
            @Valid @RequestBody DashboardLayoutPatchRequest request) {
        return R.ok(crudService.patchLayout(id, request));
    }

    @PostMapping("/{id}/publish")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<PublishResponse> publish(
            @PathVariable("id") String id,
            @Valid @RequestBody(required = false) PublishRequest request) {
        return R.ok(publishService.publish(id, request));
    }

    @PostMapping("/{id}/publish-token/rotate")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<PublishResponse> rotatePublishToken(
            @PathVariable("id") String id,
            @Valid @RequestBody(required = false) PublishRequest request) {
        return R.ok(publishService.rotatePublishToken(id, request));
    }

    @PostMapping("/{id}/unpublish")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<VersionResponse> unpublish(@PathVariable("id") String id) {
        return R.ok(publishService.unpublish(id));
    }

    @GetMapping("/{id}/publish-readiness")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<PublishReadinessResponse> publishReadiness(
            @PathVariable("id") String id,
            @RequestParam(required = false) Boolean requireAuth) {
        return R.ok(publishService.getPublishReadiness(id, requireAuth));
    }

    @PostMapping("/{id}/publish-readiness")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<PublishReadinessResponse> checkPublishReadiness(
            @PathVariable("id") String id,
            @Valid @RequestBody PublishReadinessCheckRequest request) {
        return R.ok(publishService.checkPublishReadiness(id, request));
    }

    @DeleteMapping("/{id}")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<Void> delete(@PathVariable("id") String id) {
        crudService.delete(id);
        return R.ok(null);
    }

    @PostMapping("/{id}/restore")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<VersionResponse> restore(@PathVariable("id") String id) {
        return R.ok(trashService.restore(id));
    }

    @DeleteMapping("/{id}/purge")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<Void> purge(@PathVariable("id") String id) {
        trashService.purge(id);
        return R.ok(null);
    }

    @GetMapping("/{id}/versions")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<List<DashboardVersionSummary>> versions(@PathVariable("id") String id) {
        return R.ok(versionService.listVersions(id));
    }

    @PostMapping("/{id}/versions/{version}/rollback")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<VersionResponse> rollback(
            @PathVariable("id") String id,
            @PathVariable int version) {
        return R.ok(versionService.rollback(id, version));
    }
}
