package com.easybi.server.config;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiDashboardMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * 生产环境兜底：若演示仪表盘仍处于发布态则自动取消发布（P0 运维加固）。
 */
@Component
@Profile("prod")
public class ProdDemoDashboardGuard implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ProdDemoDashboardGuard.class);
    private static final String DEMO_DASHBOARD_ID = "dashboard-sales";

    private final BiDashboardMapper dashboardMapper;

    public ProdDemoDashboardGuard(BiDashboardMapper dashboardMapper) {
        this.dashboardMapper = dashboardMapper;
    }

    @Override
    public void run(ApplicationArguments args) {
        BiDashboard demo = dashboardMapper.selectOne(new LambdaQueryWrapper<BiDashboard>()
                .eq(BiDashboard::getId, DEMO_DASHBOARD_ID)
                .isNull(BiDashboard::getDeletedAt));
        if (demo == null || !demo.published()) {
            return;
        }
        dashboardMapper.update(null, new LambdaUpdateWrapper<BiDashboard>()
                .eq(BiDashboard::getId, DEMO_DASHBOARD_ID)
                .set(BiDashboard::getIsPublished, 0)
                .set(BiDashboard::getPublishToken, null)
                .set(BiDashboard::getPublishTokenExpiresAt, null)
                .set(BiDashboard::getPublishUrl, null));
        log.warn(
                "Production demo dashboard '{}' was published on startup; automatically unpublished. "
                        + "Remove or republish manually if a demo link is required.",
                DEMO_DASHBOARD_ID);
    }
}
