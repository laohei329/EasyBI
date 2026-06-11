package com.easybi.server.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 异步导出：本地文件目录与任务保留期。绑定 {@code easybi.export.*}。
 */
@ConfigurationProperties(prefix = "easybi.export")
public record ExportProperties(
        String storageDir,
        int taskRetentionDays
) {
    public ExportProperties {
        if (storageDir == null || storageDir.isBlank()) {
            storageDir = "./data/exports";
        }
        if (taskRetentionDays <= 0) {
            taskRetentionDays = 7;
        }
    }
}
