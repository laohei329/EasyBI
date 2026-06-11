package com.easybi.server.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** 仪表盘回收站保留策略。 */
@ConfigurationProperties(prefix = "easybi.dashboard.trash")
public record DashboardTrashProperties(
        /** 是否启用定时彻底删除 */
        boolean purgeEnabled,
        /** 软删除后保留天数，超期自动 purge */
        int retentionDays
) {
    public DashboardTrashProperties() {
        this(true, 30);
    }
}
