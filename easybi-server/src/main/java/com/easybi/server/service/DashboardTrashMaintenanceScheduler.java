package com.easybi.server.service;

import com.easybi.server.config.DashboardTrashProperties;
import com.easybi.server.service.dashboard.DashboardTrashService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class DashboardTrashMaintenanceScheduler {

    private static final Logger log = LoggerFactory.getLogger(DashboardTrashMaintenanceScheduler.class);

    private final DashboardTrashService trashService;
    private final DashboardTrashProperties properties;

    public DashboardTrashMaintenanceScheduler(DashboardTrashService trashService,
                                                DashboardTrashProperties properties) {
        this.trashService = trashService;
        this.properties = properties;
    }

    /** 每日 03:00 清理超期回收站条目及关联 bi_chart / bi_dashboard_version。 */
    @Scheduled(cron = "${easybi.dashboard.trash.purge-cron:0 0 3 * * ?}")
    public void purgeExpiredTrash() {
        if (!properties.purgeEnabled()) {
            return;
        }
        try {
            int n = trashService.purgeExpiredTrash(properties.retentionDays());
            if (n > 0) {
                log.info("Scheduled trash purge completed: {} dashboards", n);
            }
        } catch (Exception e) {
            log.warn("Scheduled trash purge failed: {}", e.toString());
        }
    }
}
