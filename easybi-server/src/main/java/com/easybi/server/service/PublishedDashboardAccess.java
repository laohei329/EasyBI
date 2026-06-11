package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.validation.security.PublishTokenValidator;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/** 已发布仪表盘按 publishToken 加载与过期校验（公开 API / WS / 查询共用）。 */
@Component
public class PublishedDashboardAccess {

    private final BiDashboardMapper dashboardMapper;
    private final PublishTokenFailureMonitor failureMonitor;

    public PublishedDashboardAccess(BiDashboardMapper dashboardMapper,
                                    PublishTokenFailureMonitor failureMonitor) {
        this.dashboardMapper = dashboardMapper;
        this.failureMonitor = failureMonitor;
    }

    public BiDashboard requireByPublishToken(String publishToken) {
        return requireByPublishToken(publishToken, null);
    }

    public BiDashboard requireByPublishToken(String publishToken, String clientIp) {
        try {
            PublishTokenValidator.validate(publishToken);
        } catch (BizException e) {
            failureMonitor.recordFailure(clientIp, publishToken);
            throw e;
        }
        String token = publishToken.trim();
        BiDashboard dashboard = dashboardMapper.selectOne(new LambdaQueryWrapper<BiDashboard>()
                .eq(BiDashboard::getPublishToken, token)
                .eq(BiDashboard::getIsPublished, 1)
                .isNull(BiDashboard::getDeletedAt));
        if (dashboard == null) {
            failureMonitor.recordFailure(clientIp, token);
            throw new BizException(404, "Published dashboard not found");
        }
        assertTokenNotExpired(dashboard);
        return dashboard;
    }

    public static void assertTokenNotExpired(BiDashboard dashboard) {
        LocalDateTime expiresAt = dashboard.getPublishTokenExpiresAt();
        if (expiresAt != null && LocalDateTime.now().isAfter(expiresAt)) {
            throw new BizException(410, "Publish link has expired");
        }
    }
}
