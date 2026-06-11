package com.easybi.server.controller;

import com.easybi.common.result.R;
import com.easybi.common.constants.Permissions;
import com.easybi.server.dto.ExportChartRequest;
import com.easybi.server.dto.ExportTaskResponse;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.ExportService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/export")
public class ExportController {

    private final ExportService exportService;
    private final PermissionChecker permissionChecker;

    public ExportController(ExportService exportService, PermissionChecker permissionChecker) {
        this.exportService = exportService;
        this.permissionChecker = permissionChecker;
    }

    @PostMapping("/chart/{chartId}/excel")
    public ResponseEntity<byte[]> exportChartExcel(
            @PathVariable("chartId") String chartId,
            @RequestBody(required = false) ExportChartRequest body) {
        requireChartExportPermission(body);
        byte[] bytes = exportService.exportChartExcel(chartId, body);
        String filename = "chart-" + chartId + ".xlsx";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(bytes);
    }

    @PostMapping("/chart/{chartId}/excel/async")
    public R<ExportTaskResponse> exportChartExcelAsync(
            @PathVariable("chartId") String chartId,
            @RequestBody(required = false) ExportChartRequest body) {
        requireChartExportPermission(body);
        return R.ok(exportService.submitChartExportAsync(chartId, body));
    }

    @GetMapping("/tasks")
    public R<List<ExportTaskResponse>> listTasks() {
        permissionChecker.requirePermission(Permissions.DASHBOARD_VIEW);
        return R.ok(exportService.listMyTasks());
    }

    @GetMapping("/tasks/{taskId}")
    public R<ExportTaskResponse> getTask(@PathVariable("taskId") String taskId) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_VIEW);
        return R.ok(exportService.getTask(taskId));
    }

    @GetMapping("/tasks/{taskId}/download")
    public ResponseEntity<byte[]> downloadTask(@PathVariable("taskId") String taskId) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_VIEW);
        BiExportTaskMeta meta = resolveTaskMeta(taskId);
        byte[] bytes = exportService.downloadTaskFile(taskId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + meta.filename() + "\"")
                .contentType(MediaType.parseMediaType(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(bytes);
    }

    private void requireChartExportPermission(ExportChartRequest body) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_VIEW);
        if (body != null && body.chartConfigOverrides() != null && !body.chartConfigOverrides().isEmpty()) {
            permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        }
    }

    private BiExportTaskMeta resolveTaskMeta(String taskId) {
        ExportTaskResponse task = exportService.getTask(taskId);
        String filename = "chart-" + task.resourceId() + ".xlsx";
        return new BiExportTaskMeta(filename);
    }

    private record BiExportTaskMeta(String filename) {
    }
}
