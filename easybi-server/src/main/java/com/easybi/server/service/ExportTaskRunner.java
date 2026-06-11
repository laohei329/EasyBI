package com.easybi.server.service;

import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
public class ExportTaskRunner {

    private final ExportService exportService;

    public ExportTaskRunner(ExportService exportService) {
        this.exportService = exportService;
    }

    @Async("exportExecutor")
    public void runTask(String taskId) {
        exportService.executeTask(taskId);
    }
}
