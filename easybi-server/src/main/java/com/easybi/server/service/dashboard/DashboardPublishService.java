package com.easybi.server.service.dashboard;

import com.easybi.common.exception.BizException;
import com.easybi.server.audit.Audited;
import com.easybi.server.dto.PublishRequest;
import com.easybi.server.dto.PublishResponse;
import com.easybi.server.dto.VersionResponse;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.validation.security.PublishTokenHasher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class DashboardPublishService {

    private final DashboardSupport support;
    private final DashboardAccessPolicy dashboardAccessPolicy;
    private final DashboardVersionService versionService;

    public DashboardPublishService(DashboardSupport support,
                                   DashboardAccessPolicy dashboardAccessPolicy,
                                   DashboardVersionService versionService) {
        this.support = support;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.versionService = versionService;
    }

    @Transactional
    @Audited(action = "dashboard.publish", resourceType = "dashboard", resourceId = "#id")
    public PublishResponse publish(String id, PublishRequest request) {
        BiDashboard dashboard = dashboardAccessPolicy.requireManage(id);
        if (dashboard.published()) {
            throw new BizException(400, "Dashboard is already published; use rotatePublishToken to change the link");
        }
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
        String previousPlainForNotify = PublishTokenHasher.toNotifyPlainToken(dashboard.getPublishToken());
        dashboard.setIsPublished(0);
        dashboard.setPublishToken(null);
        dashboard.setPublishTokenExpiresAt(null);
        dashboard.setPublishUrl(null);
        dashboard.setUpdatedAt(LocalDateTime.now());
        support.dashboardMapper().updateById(dashboard);
        VersionResponse response = new VersionResponse(id, dashboard.getVersion());
        support.notifyDashboardUpdated(dashboard, "unpublish", previousPlainForNotify);
        return response;
    }

    private PublishResponse applyPublishToken(BiDashboard dashboard,
                                              PublishRequest request,
                                              boolean firstPublish,
                                              String trigger) {
        String previousStored = dashboard.getPublishToken();
        String previousPlainForNotify = PublishTokenHasher.toNotifyPlainToken(previousStored);
        String plainToken = UUID.randomUUID().toString().replace("-", "");
        dashboard.setPublishToken(PublishTokenHasher.hash(plainToken));
        if (firstPublish) {
            dashboard.setIsPublished(1);
        }
        dashboard.setPublishTokenExpiresAt(resolveTokenExpiry(dashboard, request, firstPublish));
        dashboard.setPublishUrl(null);
        dashboard.setUpdatedAt(LocalDateTime.now());
        support.dashboardMapper().updateById(dashboard);
        String publishPath = "/public/dashboard/" + plainToken;
        PublishResponse response = new PublishResponse(
                dashboard.getId(),
                plainToken,
                publishPath,
                dashboard.getVersion(),
                dashboard.getPublishTokenExpiresAt());
        support.notifyDashboardUpdated(dashboard, trigger);
        if (!firstPublish
                && previousPlainForNotify != null
                && !previousPlainForNotify.equals(plainToken)) {
            support.notifyDashboardUpdated(dashboard, trigger, previousPlainForNotify);
        }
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
}
