package com.easybi.server.config;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.service.dashboard.DashboardSupport;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * 开发环境：为演示仪表盘「销售概览」生成随机 publish_token 并匿名发布（V1 种子默认未发布）。
 */
@Component
@Profile("dev")
public class DevDemoDashboardPublishBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DevDemoDashboardPublishBootstrap.class);
    private static final String DEMO_DASHBOARD_ID = "dashboard-sales";

    private final BiDashboardMapper dashboardMapper;

    public DevDemoDashboardPublishBootstrap(BiDashboardMapper dashboardMapper) {
        this.dashboardMapper = dashboardMapper;
    }

    @Override
    public void run(ApplicationArguments args) {
        BiDashboard demo = dashboardMapper.selectOne(new LambdaQueryWrapper<BiDashboard>()
                .eq(BiDashboard::getId, DEMO_DASHBOARD_ID)
                .isNull(BiDashboard::getDeletedAt));
        if (demo == null || demo.published()) {
            return;
        }
        String token = UUID.randomUUID().toString().replace("-", "");
        String path = "/public/dashboard/" + token;
        dashboardMapper.update(null, new LambdaUpdateWrapper<BiDashboard>()
                .eq(BiDashboard::getId, DEMO_DASHBOARD_ID)
                .set(BiDashboard::getIsPublished, 1)
                .set(BiDashboard::getPublishToken, token)
                .set(BiDashboard::getPublishConfig, DashboardSupport.writePublishConfig(false))
                .set(BiDashboard::getPublishUrl, path));
        log.info("Dev demo dashboard published with random token (public path {})", path);
    }
}
