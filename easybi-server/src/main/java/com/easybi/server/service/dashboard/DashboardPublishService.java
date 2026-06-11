package com.easybi.server.service.dashboard;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.audit.Audited;
import com.easybi.server.dto.PublishRequest;
import com.easybi.server.dto.PublishResponse;
import com.easybi.server.dto.VersionResponse;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.mapper.BiDatasetMapper;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.validation.security.PublishTokenValidator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class DashboardPublishService {

    private final DashboardSupport support;
    private final DashboardAccessPolicy dashboardAccessPolicy;
    private final DashboardVersionService versionService;
    private final BiDatasetMapper datasetMapper;

    public DashboardPublishService(DashboardSupport support,
                                   DashboardAccessPolicy dashboardAccessPolicy,
                                   DashboardVersionService versionService,
                                   BiDatasetMapper datasetMapper) {
        this.support = support;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.versionService = versionService;
        this.datasetMapper = datasetMapper;
    }

    @Transactional
    @Audited(action = "dashboard.publish", resourceType = "dashboard", resourceId = "#id")
    public PublishResponse publish(String id, PublishRequest request) {
        BiDashboard dashboard = dashboardAccessPolicy.requireManage(id);
        versionService.saveVersionSnapshot(dashboard);
        return applyPublishToken(dashboard, request, true, "publish");
    }

    @Transactional
    @Audited(action = "dashboard.rotatePublishToken", resourceType = "dashboard", resourceId = "#id")
    public PublishResponse rotatePublishToken(String id, PublishRequest request) {
        BiDashboard dashboard = dashboardAccessPolicy.requireManage(id);
        if (!dashboard.published()) {
            throw new BizException(400, "Dashboard is not published");
        }
        return applyPublishToken(dashboard, request, false, "rotatePublishToken");
    }

    @Transactional
    @Audited(action = "dashboard.unpublish", resourceType = "dashboard", resourceId = "#id")
    public VersionResponse unpublish(String id) {
        BiDashboard dashboard = dashboardAccessPolicy.requireManage(id);
        if (!dashboard.published()) {
            throw new BizException(400, "Dashboard is not published");
        }
        dashboard.setIsPublished(0);
        dashboard.setPublishToken(null);
        dashboard.setPublishTokenExpiresAt(null);
        dashboard.setPublishUrl(null);
        dashboard.setUpdatedAt(LocalDateTime.now());
        support.dashboardMapper().updateById(dashboard);
        VersionResponse response = new VersionResponse(id, dashboard.getVersion());
        support.notifyDashboardUpdated(dashboard, "unpublish");
        return response;
    }

    private PublishResponse applyPublishToken(BiDashboard dashboard,
                                              PublishRequest request,
                                              boolean firstPublish,
                                              String trigger) {
        validateAnonymousPublishSafe(dashboard, request, firstPublish);
        String token = UUID.randomUUID().toString().replace("-", "");
        dashboard.setPublishToken(token);
        if (firstPublish) {
            dashboard.setIsPublished(1);
        }
        applyPublishConfig(dashboard, request, firstPublish);
        dashboard.setPublishTokenExpiresAt(resolveTokenExpiry(dashboard, request, firstPublish));
        dashboard.setPublishUrl("/public/dashboard/" + token);
        dashboard.setUpdatedAt(LocalDateTime.now());
        support.dashboardMapper().updateById(dashboard);
        PublishResponse response = new PublishResponse(
                dashboard.getId(),
                token,
                dashboard.getPublishUrl(),
                dashboard.getVersion(),
                dashboard.getPublishTokenExpiresAt());
        support.notifyDashboardUpdated(dashboard, trigger);
        return response;
    }

    private static LocalDateTime resolveTokenExpiry(BiDashboard dashboard,
                                                    PublishRequest request,
                                                    boolean firstPublish) {
        if (request != null && request.expiresInDays() != null) {
            return LocalDateTime.now().plusDays(request.expiresInDays());
        }
        if (!firstPublish) {
            return dashboard.getPublishTokenExpiresAt();
        }
        return null;
    }

    private void applyPublishConfig(BiDashboard dashboard, PublishRequest request, boolean firstPublish) {
        Boolean requireAuth = request != null ? request.requireAuth() : null;
        if (requireAuth != null) {
            dashboard.setPublishConfig(DashboardSupport.writePublishConfig(requireAuth));
            return;
        }
        if (firstPublish && (dashboard.getPublishConfig() == null || dashboard.getPublishConfig().isBlank())) {
            dashboard.setPublishConfig(DashboardSupport.writePublishConfig(true));
        }
    }

    private void validateAnonymousPublishSafe(BiDashboard dashboard, PublishRequest request, boolean firstPublish) {
        if (resolveEffectiveRequireAuth(dashboard, request, firstPublish)) {
            return;
        }
        List<BiChart> charts = support.chartMapper().selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, dashboard.getId()));
        for (BiChart chart : charts) {
            String datasetId = chart.getDatasetId();
            if (datasetId == null || datasetId.isBlank()) {
                continue;
            }
            BiDataset dataset = datasetMapper.selectById(datasetId);
            if (dataset == null || !dataset.publishSafeEnabled()) {
                throw new BizException(400,
                        "Anonymous publish requires all chart datasets to be marked publish_safe");
            }
        }
    }

    private boolean resolveEffectiveRequireAuth(BiDashboard dashboard, PublishRequest request, boolean firstPublish) {
        Boolean requireAuth = request != null ? request.requireAuth() : null;
        if (requireAuth != null) {
            return requireAuth;
        }
        if (firstPublish && (dashboard.getPublishConfig() == null || dashboard.getPublishConfig().isBlank())) {
            return true;
        }
        return support.parsePublishRequireAuth(dashboard);
    }
}
