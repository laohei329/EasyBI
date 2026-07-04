package com.easybi.server.controller;

import com.easybi.common.result.R;
import com.easybi.common.constants.Permissions;
import com.easybi.server.dto.ExportChartRequest;
import com.easybi.server.dto.ExportTaskResponse;
import com.easybi.server.security.RequirePermission;
import com.easybi.server.service.ExportService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/export")
public class ExportController {

    private final ExportService exportService;

    public ExportController(ExportService exportService) {
        this.exportService = exportService;
    }

  /** chartConfigOverrides 的资源 edit ACL 在 ExportService 内强制。 */
    @PostMapping("/chart/{chartId}/excel")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public ResponseEntity<byte[]> exportChartExcel(
            @PathVariable("chartId") String chartId,
            @Valid @RequestBody(required = false) ExportChartRequest body) {
        byte[] bytes = exportService.exportChartExcel(chartId, body);
        String filename = "chart-" + chartId + ".xlsx";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(bytes);
    }

    @PostMapping("/chart/{chartId}/excel/async")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<ExportTaskResponse> exportChartExcelAsync(
            @PathVariable("chartId") String chartId,
            @Valid @RequestBody(required = false) ExportChartRequest body) {
        return R.ok(exportService.submitChartExportAsync(chartId, body));
    }

    @GetMapping("/tasks")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<List<ExportTaskResponse>> listTasks() {
        return R.ok(exportService.listMyTasks());
    }

    @GetMapping("/tasks/{taskId}")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<ExportTaskResponse> getTask(@PathVariable("taskId") String taskId) {
        return R.ok(exportService.getTask(taskId));
    }

    @GetMapping("/tasks/{taskId}/download")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public ResponseEntity<byte[]> downloadTask(@PathVariable("taskId") String taskId) {
        BiExportTaskMeta meta = resolveTaskMeta(taskId);
        byte[] bytes = exportService.downloadTaskFile(taskId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + meta.filename() + "\"")
                .contentType(MediaType.parseMediaType(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(bytes);
    }

    private BiExportTaskMeta resolveTaskMeta(String taskId) {
        ExportTaskResponse task = exportService.getTask(taskId);
        String filename = "chart-" + task.resourceId() + ".xlsx";
        return new BiExportTaskMeta(filename);
    }

    private record BiExportTaskMeta(String filename) {
    }
}
