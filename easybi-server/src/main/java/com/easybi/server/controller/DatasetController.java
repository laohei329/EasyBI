package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.server.dto.DatasetRequest;
import com.easybi.server.dto.DatasetResponse;
import com.easybi.server.dto.FieldValuesResult;
import com.easybi.server.dto.PreviewResult;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.DatasetService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/datasets")
public class DatasetController {

    private final DatasetService datasetService;
    private final PermissionChecker permissionChecker;

    public DatasetController(DatasetService datasetService, PermissionChecker permissionChecker) {
        this.datasetService = datasetService;
        this.permissionChecker = permissionChecker;
    }

    @GetMapping
    public R<List<DatasetResponse>> list() {
        permissionChecker.requirePermission(Permissions.DATASET_VIEW);
        return R.ok(datasetService.list());
    }

    @GetMapping("/{id}")
    public R<DatasetResponse> get(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DATASET_VIEW);
        return R.ok(datasetService.get(id));
    }

    @PostMapping
    public R<DatasetResponse> create(@Valid @RequestBody DatasetRequest request) {
        permissionChecker.requirePermission(Permissions.DATASET_MANAGE);
        return R.ok(datasetService.create(request));
    }

    @PutMapping("/{id}")
    public R<DatasetResponse> update(@PathVariable("id") String id, @Valid @RequestBody DatasetRequest request) {
        permissionChecker.requirePermission(Permissions.DATASET_MANAGE);
        return R.ok(datasetService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public R<Void> delete(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DATASET_MANAGE);
        datasetService.delete(id);
        return R.ok(null);
    }

    @PostMapping("/{id}/preview")
    public R<PreviewResult> preview(@PathVariable("id") String id) {
        permissionChecker.requirePermission(Permissions.DATASET_VIEW);
        return R.ok(datasetService.preview(id));
    }

    @GetMapping("/{id}/fields/{fieldName}/values")
    public R<FieldValuesResult> fieldValues(
            @PathVariable("id") String id,
            @PathVariable("fieldName") String fieldName,
            @RequestParam(value = "parentField", required = false) String parentField,
            @RequestParam(value = "cascadeField", required = false) String cascadeField,
            @RequestParam(value = "cascadeValue", required = false) String cascadeValue,
            @RequestParam(value = "cascadeValues", required = false) List<String> cascadeValues,
            @RequestParam(value = "limit", required = false) Integer limit) {
        permissionChecker.requirePermission(Permissions.DATASET_VIEW);
        return R.ok(datasetService.listFieldValues(
                id, fieldName, parentField, cascadeField, cascadeValue, cascadeValues, limit));
    }
}
