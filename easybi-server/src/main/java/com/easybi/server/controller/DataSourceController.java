package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.metadata.adapter.model.ColumnVO;
import com.easybi.metadata.adapter.model.ConnectionTestResult;
import com.easybi.metadata.adapter.model.SchemaVO;
import com.easybi.metadata.adapter.model.TableVO;
import com.easybi.server.dto.DataSourceRequest;
import com.easybi.server.dto.DataSourceResponse;
import com.easybi.server.security.RequirePermission;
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

    public DataSourceController(DataSourceService dataSourceService) {
        this.dataSourceService = dataSourceService;
    }

    @GetMapping
    @RequirePermission(Permissions.DATASOURCE_VIEW)
    public R<List<DataSourceResponse>> list() {
        return R.ok(dataSourceService.list());
    }

    @GetMapping("/{id}")
    @RequirePermission(Permissions.DATASOURCE_VIEW)
    public R<DataSourceResponse> get(@PathVariable("id") String id) {
        return R.ok(dataSourceService.getById(id));
    }

    @PostMapping
    @RequirePermission(Permissions.DATASOURCE_MANAGE)
    public R<DataSourceResponse> create(@Valid @RequestBody DataSourceRequest request) {
        return R.ok(dataSourceService.create(request));
    }

    @PutMapping("/{id}")
    @RequirePermission(Permissions.DATASOURCE_VIEW)
    public R<DataSourceResponse> update(@PathVariable("id") String id, @Valid @RequestBody DataSourceRequest request) {
        return R.ok(dataSourceService.update(id, request));
    }

    @DeleteMapping("/{id}")
    @RequirePermission(Permissions.DATASOURCE_VIEW)
    public R<Void> delete(@PathVariable("id") String id) {
        dataSourceService.delete(id);
        return R.ok(null);
    }

    @PostMapping("/test")
    @RequirePermission(Permissions.DATASOURCE_MANAGE)
    public R<ConnectionTestResult> testNew(@Valid @RequestBody DataSourceRequest request) {
        return R.ok(dataSourceService.testConnection(request));
    }

    @PostMapping("/{id}/test")
    @RequirePermission(Permissions.DATASOURCE_MANAGE)
    public R<ConnectionTestResult> testExisting(@PathVariable("id") String id) {
        return R.ok(dataSourceService.testExisting(id));
    }

    @GetMapping("/{id}/schemas")
    @RequirePermission(Permissions.DATASOURCE_VIEW)
    public R<List<SchemaVO>> schemas(@PathVariable("id") String id) {
        return R.ok(dataSourceService.listSchemas(id));
    }

    @GetMapping("/{id}/tables")
    @RequirePermission(Permissions.DATASOURCE_VIEW)
    public R<List<TableVO>> tables(@PathVariable("id") String id, @RequestParam String schema) {
        return R.ok(dataSourceService.listTables(id, schema));
    }

    @GetMapping("/{id}/tables/{table}/columns")
    @RequirePermission(Permissions.DATASOURCE_VIEW)
    public R<List<ColumnVO>> columns(@PathVariable("id") String id,
                                     @PathVariable("table") String table,
                                     @RequestParam String schema) {
        return R.ok(dataSourceService.listColumns(id, schema, table));
    }
}
