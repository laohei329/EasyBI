package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.metadata.adapter.model.ColumnVO;
import com.easybi.metadata.adapter.model.ConnectionTestResult;
import com.easybi.metadata.adapter.model.SchemaVO;
import com.easybi.metadata.adapter.model.TableVO;
import com.easybi.server.dto.DataSourceRequest;
import com.easybi.server.dto.DataSourceResponse;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.DataSourceService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 外部数据源管理 API（architecture 8.3）。
 */
@RestController
@RequestMapping("/api/v1/datasources")
public class DataSourceController {

    private final DataSourceService dataSourceService;
    private final PermissionChecker permissionChecker;

    public DataSourceController(DataSourceService dataSourceService, PermissionChecker permissionChecker) {
        this.dataSourceService = dataSourceService;
        this.permissionChecker = permissionChecker;
    }

    @GetMapping
    public R<List<DataSourceResponse>> list() {
        permissionChecker.requirePermission(Permissions.DATASOURCE_VIEW);
        return R.ok(dataSourceService.list());
    }

    @GetMapping("/{id}")
    public R<DataSourceResponse> get(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DATASOURCE_VIEW);
        return R.ok(dataSourceService.getById(id));
    }

    @PostMapping
    public R<DataSourceResponse> create(@Valid @RequestBody DataSourceRequest request) {
        permissionChecker.requirePermission(Permissions.DATASOURCE_MANAGE);
        return R.ok(dataSourceService.create(request));
    }

    @PutMapping("/{id}")
    public R<DataSourceResponse> update(@PathVariable("id") String id, @Valid @RequestBody DataSourceRequest request) {
        permissionChecker.requirePermission(Permissions.DATASOURCE_MANAGE);
        return R.ok(dataSourceService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public R<Void> delete(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DATASOURCE_MANAGE);
        dataSourceService.delete(id);
        return R.ok(null);
    }

    @PostMapping("/test")
    public R<ConnectionTestResult> testNew(@Valid @RequestBody DataSourceRequest request) {
        permissionChecker.requirePermission(Permissions.DATASOURCE_MANAGE);
        return R.ok(dataSourceService.testConnection(request));
    }

    @PostMapping("/{id}/test")
    public R<ConnectionTestResult> testExisting(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DATASOURCE_MANAGE);
        return R.ok(dataSourceService.testExisting(id));
    }

    @GetMapping("/{id}/schemas")
    public R<List<SchemaVO>> schemas(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DATASOURCE_VIEW);
        return R.ok(dataSourceService.listSchemas(id));
    }

    @GetMapping("/{id}/tables")
    public R<List<TableVO>> tables(@PathVariable("id") String id, @RequestParam String schema) {
        permissionChecker.requirePermission(Permissions.DATASOURCE_VIEW);
        return R.ok(dataSourceService.listTables(id, schema));
    }

    @GetMapping("/{id}/tables/{table}/columns")
    public R<List<ColumnVO>> columns(@PathVariable("id") String id,
                                     @PathVariable("table") String table,
                                     @RequestParam String schema) {
        permissionChecker.requirePermission(Permissions.DATASOURCE_VIEW);
        return R.ok(dataSourceService.listColumns(id, schema, table));
    }
}
