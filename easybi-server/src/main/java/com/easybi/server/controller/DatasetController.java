package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.server.dto.DatasetRequest;
import com.easybi.server.dto.DatasetResponse;
import com.easybi.server.dto.FieldValuesResult;
import com.easybi.server.dto.PreviewResult;
import com.easybi.server.security.RequirePermission;
import com.easybi.server.service.DatasetService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 数据集 CRUD / 预览 / 字段值查询。
 * <p>方案 A：Controller 注解为全局 RBAC 最低进门；资源 edit/manage ACL 在 {@link DatasetService} 中强制
 *（如 update/preview → edit ACL，delete → manage ACL；create 另需数据源 edit ACL）。
 * delete 在 Controller 层另需全局 {@code dataset:manage}。
 */
@RestController
@RequestMapping("/api/v1/datasets")
public class DatasetController {

    private final DatasetService datasetService;

    public DatasetController(DatasetService datasetService) {
        this.datasetService = datasetService;
    }

    @GetMapping
    @RequirePermission(Permissions.DATASET_VIEW)
    public R<List<DatasetResponse>> list() {
        return R.ok(datasetService.list());
    }

    @GetMapping("/{id}")
    @RequirePermission(Permissions.DATASET_VIEW)
    public R<DatasetResponse> get(@PathVariable("id") String id) {
        return R.ok(datasetService.get(id));
    }

    @PostMapping
    @RequirePermission(Permissions.DATASET_MANAGE)
    public R<DatasetResponse> create(@Valid @RequestBody DatasetRequest request) {
        return R.ok(datasetService.create(request));
    }

    @PutMapping("/{id}")
    @RequirePermission(Permissions.DATASET_VIEW)
    public R<DatasetResponse> update(@PathVariable("id") String id, @Valid @RequestBody DatasetRequest request) {
        return R.ok(datasetService.update(id, request));
    }

    @DeleteMapping("/{id}")
    @RequirePermission(Permissions.DATASET_MANAGE)
    public R<Void> delete(@PathVariable("id") String id) {
        datasetService.delete(id);
        return R.ok(null);
    }

    @PostMapping("/{id}/preview")
    @RequirePermission(Permissions.DATASET_VIEW)
    public R<PreviewResult> preview(@PathVariable("id") String id) {
        return R.ok(datasetService.preview(id));
    }

    @GetMapping("/{id}/fields/{fieldName}/values")
    @RequirePermission(Permissions.DATASET_VIEW)
    public R<FieldValuesResult> fieldValues(
            @PathVariable("id") String id,
            @PathVariable("fieldName") String fieldName,
            @RequestParam(value = "parentField", required = false) String parentField,
            @RequestParam(value = "cascadeField", required = false) String cascadeField,
            @RequestParam(value = "cascadeValue", required = false) String cascadeValue,
            @RequestParam(value = "cascadeValues", required = false) List<String> cascadeValues,
            @RequestParam(value = "limit", required = false) Integer limit) {
        return R.ok(datasetService.listFieldValues(
                id, fieldName, parentField, cascadeField, cascadeValue, cascadeValues, limit));
    }
}
