package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.dto.DashboardQueryRequest;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.EasyBiUserDetails;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;

/** 已发布仪表盘查询（均需登录；持有效 publishToken 可访问该盘及引用数据集）。 */
@Service
public class PublishedDashboardQueryService {

    private final ObjectMapper objectMapper;
    private final DashboardAccessPolicy dashboardAccessPolicy;
    private final DashboardQueryService dashboardQueryService;

    public PublishedDashboardQueryService(ObjectMapper objectMapper,
                                          DashboardAccessPolicy dashboardAccessPolicy,
                                          DashboardQueryService dashboardQueryService) {
        this.objectMapper = objectMapper;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.dashboardQueryService = dashboardQueryService;
    }

    public List<ChartQueryResult> queryPublishedDashboard(
            BiDashboard dashboard,
            DashboardQueryRequest body) {
        requirePublishedAuthenticated(dashboard, "Authentication required to query dashboards");
        dashboardAccessPolicy.requirePublishedView(dashboard);
        JsonNode layout = parseLayout(dashboard);
        return dashboardQueryService.queryDashboardWithLayout(
                dashboard.getId(), layout, body);
    }

    /** 公开 GET 元数据：登录 + 持有效 publishToken。 */
    public void requirePublishedMetadataAccess(BiDashboard dashboard) {
        requirePublishedAuthenticated(dashboard, "Authentication required for this published dashboard");
        dashboardAccessPolicy.requirePublishedView(dashboard);
    }

    private void requirePublishedAuthenticated(BiDashboard dashboard, String unauthenticatedMessage) {
        if (!dashboard.published()) {
            throw new BizException(403, "Dashboard is not published");
        }
        if (!isAuthenticated()) {
            throw new BizException(401, unauthenticatedMessage);
        }
    }

    private JsonNode parseLayout(BiDashboard dashboard) {
        String json = dashboard.getLayoutConfig();
        if (json == null || json.isBlank()) {
            return objectMapper.createObjectNode();
        }
        try {
            return objectMapper.readTree(json);
        } catch (Exception e) {
            return objectMapper.createObjectNode();
        }
    }

    private boolean isAuthenticated() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getPrincipal() instanceof EasyBiUserDetails;
    }
}
