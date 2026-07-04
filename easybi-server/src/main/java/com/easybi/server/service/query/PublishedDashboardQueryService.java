package com.easybi.server.service.query;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.dto.RuntimeFilterDto;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.ResourceAccessService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

/** 已发布 / 匿名公开仪表盘查询。 */
@Service
public class PublishedDashboardQueryService {

    private static final Logger log = LoggerFactory.getLogger(PublishedDashboardQueryService.class);

    private final BiDashboardMapper dashboardMapper;
    private final ObjectMapper objectMapper;
    private final ResourceAccessService resourceAccessService;
    private final DashboardQueryService dashboardQueryService;

    public PublishedDashboardQueryService(BiDashboardMapper dashboardMapper,
                                          ObjectMapper objectMapper,
                                          ResourceAccessService resourceAccessService,
                                          DashboardQueryService dashboardQueryService) {
        this.dashboardMapper = dashboardMapper;
        this.objectMapper = objectMapper;
        this.resourceAccessService = resourceAccessService;
        this.dashboardQueryService = dashboardQueryService;
    }

    public List<ChartQueryResult> queryDashboardPublic(
            String dashboardId,
            List<String> widgetIds,
            List<RuntimeFilterDto> runtimeFilters,
            Map<String, List<RuntimeFilterDto>> chartFilters) {
        BiDashboard dashboard = dashboardMapper.selectOne(
                new LambdaQueryWrapper<BiDashboard>()
                        .eq(BiDashboard::getId, dashboardId)
                        .eq(BiDashboard::getIsPublished, 1)
                        .isNull(BiDashboard::getDeletedAt));
        if (dashboard == null) {
            throw new BizException(404, "Published dashboard not found");
        }
        if (parseRequireAuth(dashboard)) {
            throw new BizException(403, "This dashboard requires authentication");
        }
        resourceAccessService.requireAnonymousPublishedAccess(dashboard);
        return dashboardQueryService.executeBatch(
                dashboardId, widgetIds, runtimeFilters, chartFilters, null, null, true);
    }

    public List<ChartQueryResult> queryPublishedDashboard(
            BiDashboard dashboard,
            List<String> widgetIds,
            List<RuntimeFilterDto> runtimeFilters,
            Map<String, List<RuntimeFilterDto>> chartFilters) {
        if (!dashboard.published()) {
            throw new BizException(403, "Dashboard is not published");
        }
        if (parseRequireAuth(dashboard)) {
            if (!isAuthenticated()) {
                throw new BizException(401, "Authentication required for this published dashboard");
            }
            resourceAccessService.requirePublishedDashboardView(dashboard);
            return dashboardQueryService.executeBatch(
                    dashboard.getId(), widgetIds, runtimeFilters, chartFilters, null, null, false);
        }
        if (isAuthenticated()) {
            resourceAccessService.requirePublishedDashboardView(dashboard);
            return dashboardQueryService.executeBatch(
                    dashboard.getId(), widgetIds, runtimeFilters, chartFilters, null, null, false);
        }
        return queryDashboardPublic(dashboard.getId(), widgetIds, runtimeFilters, chartFilters);
    }

    public void requirePublishedQueryAuth(BiDashboard dashboard) {
        if (parseRequireAuth(dashboard) && !isAuthenticated()) {
            throw new BizException(401, "Authentication required for this published dashboard");
        }
    }

    /** 公开 GET 元数据：与 query 路径相同的登录 + 资源 ACL 校验。 */
    public void requirePublishedMetadataAccess(BiDashboard dashboard) {
        if (!dashboard.published()) {
            throw new BizException(403, "Dashboard is not published");
        }
        if (parseRequireAuth(dashboard)) {
            if (!isAuthenticated()) {
                throw new BizException(401, "Authentication required for this published dashboard");
            }
            resourceAccessService.requirePublishedDashboardView(dashboard);
            return;
        }
        if (isAuthenticated()) {
            resourceAccessService.requirePublishedDashboardView(dashboard);
            return;
        }
        resourceAccessService.requireAnonymousPublishedAccess(dashboard);
    }

    public boolean requiresPublishedLogin(BiDashboard dashboard) {
        return parseRequireAuth(dashboard);
    }

    public boolean parseRequireAuth(BiDashboard dashboard) {
        String json = dashboard.getPublishConfig();
        if (json == null || json.isBlank()) {
            return true;
        }
        try {
            JsonNode node = objectMapper.readTree(json).path("requireAuth");
            if (node.isMissingNode() || node.isNull()) {
                return true;
            }
            if (node.isBoolean()) {
                return node.asBoolean();
            }
            if (node.isTextual()) {
                return "true".equalsIgnoreCase(node.asText());
            }
            if (node.isNumber()) {
                return node.asInt() != 0;
            }
            return true;
        } catch (Exception e) {
            log.warn("Invalid publishConfig for dashboard {}: {}", dashboard.getId(), e.getMessage());
            return true;
        }
    }

    private boolean isAuthenticated() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getPrincipal() instanceof EasyBiUserDetails;
    }
}
