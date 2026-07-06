package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.server.dto.*;
import com.easybi.server.security.RequirePermission;
import com.easybi.server.service.DatasetService;
import com.easybi.server.service.dashboard.DashboardCrudService;
import com.easybi.server.service.dashboard.DashboardPublishService;
import com.easybi.server.service.dashboard.DashboardTrashService;
import com.easybi.server.service.dashboard.DashboardVersionService;
import com.easybi.server.service.query.DashboardScopeRequestParser;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 仪表盘 CRUD / 发布 / 布局。
 * <p>方案 A：本类方法注解为全局 RBAC 最低进门（多为 {@code dashboard:view}）；
 * 资源级 edit/manage ACL 在 {@link com.easybi.server.service.dashboard.DashboardCrudService}
 * 等 Service 中强制（如 save/patchLayout → edit ACL；publish/delete/restore/versions → manage ACL）。
 * manage 类写操作在 Controller 层另需全局 {@code dashboard:manage}。
 */
@RestController
@RequestMapping("/api/v1/dashboards")
public class DashboardController {

    private final DashboardCrudService crudService;
    private final DashboardPublishService publishService;
    private final DashboardTrashService trashService;
    private final DashboardVersionService versionService;
    private final DatasetService datasetService;
    private final ObjectMapper objectMapper;

    public DashboardController(DashboardCrudService crudService,
                               DashboardPublishService publishService,
                               DashboardTrashService trashService,
                               DashboardVersionService versionService,
                               DatasetService datasetService,
                               ObjectMapper objectMapper) {
        this.crudService = crudService;
        this.publishService = publishService;
        this.trashService = trashService;
        this.versionService = versionService;
        this.datasetService = datasetService;
        this.objectMapper = objectMapper;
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

    @GetMapping("/{id}/datasets/{datasetId}/fields/{fieldName}/values")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<FieldValuesResult> fieldValues(
            @PathVariable("id") String id,
            @PathVariable String datasetId,
            @PathVariable String fieldName,
            @RequestParam(value = "parentField", required = false) String parentField,
            @RequestParam(value = "cascadeField", required = false) String cascadeField,
            @RequestParam(value = "cascadeValue", required = false) String cascadeValue,
            @RequestParam(value = "cascadeValues", required = false) List<String> cascadeValues,
            @RequestParam(value = "limit", required = false) Integer limit,
            @RequestParam(value = "tabActiveKeys", required = false) String tabActiveKeysJson,
            @RequestParam(value = "viewportWidth", required = false) Integer viewportWidth,
            @RequestParam(value = "layoutMode", required = false) String layoutMode) {
        Map<String, String> tabActiveKeys =
                DashboardScopeRequestParser.parseTabActiveKeys(objectMapper, tabActiveKeysJson);
        return R.ok(datasetService.listFieldValuesForDashboard(
                id, datasetId, fieldName, parentField,
                cascadeField, cascadeValue, cascadeValues, limit,
                tabActiveKeys, viewportWidth, layoutMode));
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
    @RequirePermission(Permissions.DASHBOARD_MANAGE)
    public R<PublishResponse> publish(
            @PathVariable("id") String id,
            @Valid @RequestBody(required = false) PublishRequest request) {
        return R.ok(publishService.publish(id, request));
    }

    @PostMapping("/{id}/publish-token/rotate")
    @RequirePermission(Permissions.DASHBOARD_MANAGE)
    public R<PublishResponse> rotatePublishToken(
            @PathVariable("id") String id,
            @Valid @RequestBody(required = false) PublishRequest request) {
        return R.ok(publishService.rotatePublishToken(id, request));
    }

    @PostMapping("/{id}/unpublish")
    @RequirePermission(Permissions.DASHBOARD_MANAGE)
    public R<VersionResponse> unpublish(@PathVariable("id") String id) {
        return R.ok(publishService.unpublish(id));
    }

    @DeleteMapping("/{id}")
    @RequirePermission(Permissions.DASHBOARD_MANAGE)
    public R<Void> delete(@PathVariable("id") String id) {
        crudService.delete(id);
        return R.ok(null);
    }

    @PostMapping("/{id}/restore")
    @RequirePermission(Permissions.DASHBOARD_MANAGE)
    public R<VersionResponse> restore(@PathVariable("id") String id) {
        return R.ok(trashService.restore(id));
    }

    @DeleteMapping("/{id}/purge")
    @RequirePermission(Permissions.DASHBOARD_MANAGE)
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
    @RequirePermission(Permissions.DASHBOARD_MANAGE)
    public R<VersionResponse> rollback(
            @PathVariable("id") String id,
            @PathVariable int version) {
        return R.ok(versionService.rollback(id, version));
    }
}
