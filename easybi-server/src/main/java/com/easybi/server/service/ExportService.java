package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.audit.Audited;
import com.easybi.server.config.ExportProperties;
import com.easybi.server.constants.ExportTaskStatus;
import com.easybi.server.dto.ExportChartRequest;
import com.easybi.server.dto.ExportTaskResponse;
import com.easybi.server.dto.RuntimeFilterDto;
import com.easybi.server.entity.BiExportTask;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.easybi.server.mapper.BiExportTaskMapper;
import com.easybi.server.security.SecurityContextRunner;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.query.ChartQueryService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ExportService {

    private static final Logger log = LoggerFactory.getLogger(ExportService.class);
    private static final String TASK_TYPE_EXCEL = "excel";
    private static final String RESOURCE_TYPE_CHART = "chart";

    private final ChartQueryService chartQueryService;
    private final BiExportTaskMapper exportTaskMapper;
    private final UserContextService userContextService;
    private final ObjectMapper objectMapper;
    private final ExportProperties exportProperties;
    private final ExportTaskRunner exportTaskRunner;
    private final SecurityContextRunner securityContextRunner;

    public ExportService(ChartQueryService chartQueryService,
                         BiExportTaskMapper exportTaskMapper,
                         UserContextService userContextService,
                         ObjectMapper objectMapper,
                         ExportProperties exportProperties,
                         @Lazy ExportTaskRunner exportTaskRunner,
                         SecurityContextRunner securityContextRunner) {
        this.chartQueryService = chartQueryService;
        this.exportTaskMapper = exportTaskMapper;
        this.userContextService = userContextService;
        this.objectMapper = objectMapper;
        this.exportProperties = exportProperties;
        this.exportTaskRunner = exportTaskRunner;
        this.securityContextRunner = securityContextRunner;
    }

    @Audited(action = "export.chart", resourceType = "chart", resourceId = "#chartId")
    public byte[] exportChartExcel(String chartId, ExportChartRequest body) {
        return buildExcelBytes(chartId, body);
    }

    @Transactional
    @Audited(action = "export.chart.async", resourceType = "chart", resourceId = "#chartId")
    public ExportTaskResponse submitChartExportAsync(String chartId, ExportChartRequest body) {
        chartQueryService.validateChartExportAccess(chartId);
        BiExportTask task = new BiExportTask();
        task.setId(UUID.randomUUID().toString());
        task.setTenantId(userContextService.currentTenantId());
        task.setUserId(userContextService.currentUserId());
        task.setTaskType(TASK_TYPE_EXCEL);
        task.setResourceType(RESOURCE_TYPE_CHART);
        task.setResourceId(chartId);
        task.setRequestPayload(serializeRequest(body));
        task.setStatus(ExportTaskStatus.PENDING);
        task.setProgress(0);
        LocalDateTime now = LocalDateTime.now();
        task.setCreatedAt(now);
        task.setUpdatedAt(now);
        exportTaskMapper.insert(task);
        exportTaskRunner.runTask(task.getId());
        return toResponse(task);
    }

    public List<ExportTaskResponse> listMyTasks() {
        Page<BiExportTask> page = new Page<>(1, 50);
        return exportTaskMapper.selectPage(page, new LambdaQueryWrapper<BiExportTask>()
                        .eq(BiExportTask::getTenantId, userContextService.currentTenantId())
                        .eq(BiExportTask::getUserId, userContextService.currentUserId())
                        .orderByDesc(BiExportTask::getCreatedAt))
                .getRecords()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public ExportTaskResponse getTask(String taskId) {
        return toResponse(requireOwnedTask(taskId));
    }

    public byte[] downloadTaskFile(String taskId) {
        BiExportTask task = requireOwnedTask(taskId);
        if (!ExportTaskStatus.COMPLETED.equals(task.getStatus())) {
            throw new BizException(409, "Export not ready");
        }
        if (task.getExpiresAt() != null && task.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new BizException(410, "Export file expired");
        }
        Path path = resolveOwnedExportFile(task);
        if (!Files.isRegularFile(path)) {
            throw new BizException(404, "Export file missing");
        }
        try {
            return Files.readAllBytes(path);
        } catch (IOException e) {
            throw new BizException(500, "Failed to read export file");
        }
    }

    /** 防止 DB 中 filePath 被篡改导致路径穿越。 */
    Path resolveOwnedExportFile(BiExportTask task) {
        if (task.getFilePath() == null || task.getFilePath().isBlank()) {
            throw new BizException(404, "Export file missing");
        }
        Path storageRoot = Path.of(exportProperties.storageDir()).toAbsolutePath().normalize();
        Path file = Path.of(task.getFilePath()).toAbsolutePath().normalize();
        if (!file.startsWith(storageRoot)) {
            throw new BizException(403, "Forbidden");
        }
        return file;
    }

    public void executeTask(String taskId) {
        BiExportTask task = exportTaskMapper.selectById(taskId);
        if (task == null || !ExportTaskStatus.PENDING.equals(task.getStatus())) {
            return;
        }
        securityContextRunner.runAs(task.getUserId(), task.getTenantId(), () -> runExport(task));
    }

    /** 清理过期任务记录与本地文件。 */
    public int purgeExpiredTasks() {
        List<BiExportTask> expired = exportTaskMapper.selectList(new LambdaQueryWrapper<BiExportTask>()
                .isNotNull(BiExportTask::getExpiresAt)
                .lt(BiExportTask::getExpiresAt, LocalDateTime.now()));
        int removed = 0;
        for (BiExportTask task : expired) {
            deleteTaskFile(task);
            exportTaskMapper.deleteById(task.getId());
            removed++;
        }
        return removed;
    }

    private void runExport(BiExportTask task) {
        markRunning(task);
        try {
            ExportChartRequest body = deserializeRequest(task.getRequestPayload());
            byte[] bytes = buildExcelBytes(task.getResourceId(), body);
            Path file = writeExportFile(task, bytes);
            markCompleted(task, file);
        } catch (Exception e) {
            log.warn("Export task {} failed: {}", task.getId(), e.getMessage());
            markFailed(task, e.getMessage());
        }
    }

    private void deleteTaskFile(BiExportTask task) {
        if (task.getFilePath() == null || task.getFilePath().isBlank()) {
            return;
        }
        try {
            Path file = resolveOwnedExportFile(task);
            Files.deleteIfExists(file);
        } catch (BizException e) {
            if (e.getCode() == 403) {
                log.warn("Skipped deleting export file outside storage root: {}", task.getFilePath());
                return;
            }
            throw e;
        } catch (IOException e) {
            log.debug("Failed to delete export file {}: {}", task.getFilePath(), e.toString());
        }
    }

    private byte[] buildExcelBytes(String chartId, ExportChartRequest body) {
        List<RuntimeFilterDto> runtimeFilters = body != null ? body.runtimeFilters() : null;
        Map<String, List<RuntimeFilterDto>> chartFilters = body != null ? body.chartFilters() : null;
        Map<String, JsonNode> overrides = body != null ? body.chartConfigOverrides() : null;
        ChartQueryResult result = chartQueryService.queryChartExport(
                chartId, null, runtimeFilters, chartFilters, overrides);
        try (XSSFWorkbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("data");
            int startRow = 0;
            if (result.truncated() && result.rowLimit() > 0) {
                Row notice = sheet.createRow(0);
                notice.createCell(0).setCellValue(
                        "注意：查询结果已截断至 " + result.rowLimit() + " 行（共返回 "
                                + result.rowCount() + " 行）");
                startRow = 1;
            }
            Row header = sheet.createRow(startRow);
            List<String> columns = result.columns();
            for (int i = 0; i < columns.size(); i++) {
                header.createCell(i).setCellValue(columns.get(i));
            }
            int rowIdx = startRow + 1;
            for (Map<String, Object> dataRow : result.rows()) {
                Row row = sheet.createRow(rowIdx++);
                for (int i = 0; i < columns.size(); i++) {
                    Object val = dataRow.get(columns.get(i));
                    row.createCell(i).setCellValue(val != null ? String.valueOf(val) : "");
                }
            }
            for (int i = 0; i < columns.size(); i++) {
                sheet.autoSizeColumn(i);
            }
            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Excel export failed", e);
        }
    }

    private Path writeExportFile(BiExportTask task, byte[] bytes) throws IOException {
        Path dir = Path.of(exportProperties.storageDir(), task.getTenantId());
        Files.createDirectories(dir);
        Path file = dir.resolve(task.getId() + ".xlsx");
        Files.write(file, bytes);
        return file.toAbsolutePath().normalize();
    }

    private void markRunning(BiExportTask task) {
        task.setStatus(ExportTaskStatus.RUNNING);
        task.setProgress(10);
        task.setUpdatedAt(LocalDateTime.now());
        exportTaskMapper.updateById(task);
    }

    private void markCompleted(BiExportTask task, Path file) {
        task.setStatus(ExportTaskStatus.COMPLETED);
        task.setProgress(100);
        task.setFilePath(file.toString());
        task.setErrorMessage(null);
        task.setExpiresAt(LocalDateTime.now().plusDays(exportProperties.taskRetentionDays()));
        task.setUpdatedAt(LocalDateTime.now());
        exportTaskMapper.updateById(task);
    }

    private void markFailed(BiExportTask task, String message) {
        task.setStatus(ExportTaskStatus.FAILED);
        task.setProgress(0);
        String msg = message != null && message.length() > 2000 ? message.substring(0, 2000) : message;
        task.setErrorMessage(msg);
        task.setUpdatedAt(LocalDateTime.now());
        exportTaskMapper.updateById(task);
    }

    private BiExportTask requireOwnedTask(String taskId) {
        BiExportTask task = exportTaskMapper.selectById(taskId);
        if (task == null) {
            throw new BizException(404, "Export task not found");
        }
        if (!userContextService.currentUserId().equals(task.getUserId())
                || !userContextService.currentTenantId().equals(task.getTenantId())) {
            throw new BizException(403, "Forbidden");
        }
        return task;
    }

    private String serializeRequest(ExportChartRequest body) {
        try {
            return objectMapper.writeValueAsString(body != null ? body : new ExportChartRequest(null, null, null));
        } catch (JsonProcessingException e) {
            throw new BizException(400, "Invalid export request");
        }
    }

    private ExportChartRequest deserializeRequest(String json) {
        if (json == null || json.isBlank()) {
            return new ExportChartRequest(null, null, null);
        }
        try {
            return objectMapper.readValue(json, ExportChartRequest.class);
        } catch (JsonProcessingException e) {
            throw new BizException(400, "Invalid stored export request");
        }
    }

    private ExportTaskResponse toResponse(BiExportTask task) {
        return new ExportTaskResponse(
                task.getId(),
                task.getTaskType(),
                task.getResourceType(),
                task.getResourceId(),
                task.getStatus(),
                task.getProgress() != null ? task.getProgress() : 0,
                task.getErrorMessage(),
                task.getExpiresAt(),
                task.getCreatedAt(),
                task.getUpdatedAt());
    }
}
