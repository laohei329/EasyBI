package com.easybi.server.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class ExportMaintenanceScheduler {

    private static final Logger log = LoggerFactory.getLogger(ExportMaintenanceScheduler.class);

    private final ExportService exportService;

    public ExportMaintenanceScheduler(ExportService exportService) {
        this.exportService = exportService;
    }

    @Scheduled(cron = "${easybi.export.purge-cron:0 30 3 * * ?}")
    public void purgeExpiredExports() {
        try {
            int n = exportService.purgeExpiredTasks();
            if (n > 0) {
                log.info("Scheduled export purge completed: {} tasks", n);
            }
        } catch (Exception e) {
            log.warn("Scheduled export purge failed: {}", e.toString());
        }
    }
}
