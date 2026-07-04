package com.easybi.server.service.dashboard;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.constants.ChartTypes;
import com.easybi.common.exception.BizException;
import com.easybi.server.audit.Audited;
import com.easybi.server.dto.PublishReadinessCheckRequest;
import com.easybi.server.dto.PublishReadinessResponse;
import com.easybi.server.dto.PublishRequest;
import com.easybi.server.dto.PublishResponse;
import com.easybi.server.dto.VersionResponse;
import com.easybi.server.dto.ChartDto;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.mapper.BiDatasetMapper;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.service.query.ChartQuerySupport;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class DashboardPublishService {

    private final DashboardSupport support;
    private final DashboardAccessPolicy dashboardAccessPolicy;
    private final DashboardVersionService versionService;
    private final BiDatasetMapper datasetMapper;
    private final ChartQuerySupport chartQuerySupport;

    public DashboardPublishService(DashboardSupport support,
                                   DashboardAccessPolicy dashboardAccessPolicy,
                                   DashboardVersionService versionService,
                                   BiDatasetMapper datasetMapper,
                                   ChartQuerySupport chartQuerySupport) {
        this.support = support;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.versionService = versionService;
        this.datasetMapper = datasetMapper;
        this.chartQuerySupport = chartQuerySupport;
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

    public PublishReadinessResponse getPublishReadiness(String id, Boolean requireAuth) {
        BiDashboard dashboard = dashboardAccessPolicy.requireManage(id);
        return buildPublishReadiness(dashboard, requireAuth, null);
    }

    public PublishReadinessResponse checkPublishReadiness(String id, PublishReadinessCheckRequest request) {
        BiDashboard dashboard = dashboardAccessPolicy.requireManage(id);
        return buildPublishReadiness(dashboard, request.requireAuth(), request.charts());
    }

    /**
     * 已匿名发布的仪表盘在 save/patchLayout 时须保持公开约束（与 publish 同源逻辑）。
     */
    public void requireAnonymousPublishSafeForCharts(BiDashboard dashboard, List<ChartDto> charts) {
        if (!dashboard.published() || support.parsePublishRequireAuth(dashboard)) {
            return;
        }
        List<String> issues = collectAnonymousPublishIssuesFromDto(charts != null ? charts : List.of());
        if (!issues.isEmpty()) {
            throw new BizException(400, issues.get(0));
        }
    }

    private PublishReadinessResponse buildPublishReadiness(
            BiDashboard dashboard,
            Boolean requireAuth,
            List<ChartDto> draftCharts) {
        if (Boolean.TRUE.equals(requireAuth)) {
            return new PublishReadinessResponse(List.of());
        }
        if (requireAuth == null && support.parsePublishRequireAuth(dashboard)) {
            return new PublishReadinessResponse(List.of());
        }
        List<String> issues = draftCharts != null
                ? collectAnonymousPublishIssuesFromDto(draftCharts)
                : collectAnonymousPublishIssues(dashboard);
        return new PublishReadinessResponse(issues);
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
        List<String> issues = collectAnonymousPublishIssues(dashboard);
        if (!issues.isEmpty()) {
            throw new BizException(400, issues.get(0));
        }
    }

    private List<String> collectAnonymousPublishIssues(BiDashboard dashboard) {
        List<BiChart> charts = support.chartMapper().selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, dashboard.getId()));
        List<String> issues = new ArrayList<>();
        for (BiChart chart : charts) {
            JsonNode config = parseChartConfig(chart);
            collectChartPublishIssues(
                    issues,
                    chart.getId(),
                    chart.getTitle(),
                    chart.getDatasetId(),
                    chartQuerySupport.resolveChartType(chart.getChartType(), config));
        }
        return issues;
    }

    private List<String> collectAnonymousPublishIssuesFromDto(List<ChartDto> charts) {
        List<String> issues = new ArrayList<>();
        for (ChartDto chart : charts) {
            JsonNode config = chart.config() != null ? chart.config() : support.objectMapper().createObjectNode();
            collectChartPublishIssues(
                    issues,
                    chart.id(),
                    chart.title(),
                    chart.datasetId(),
                    chartQuerySupport.resolveChartType(chart.chartType(), config));
        }
        return issues;
    }

    private void collectChartPublishIssues(
            List<String> issues,
            String chartId,
            String title,
            String datasetId,
            String chartType) {
        String label = chartLabel(title, chartId);
        if (!ChartTypes.PUBLIC_ALLOWED.contains(chartType)) {
            issues.add(String.format("图表「%s」：类型「%s」不支持匿名公开访问", label, chartTypeLabel(chartType)));
        }
        if (datasetId == null || datasetId.isBlank()) {
            return;
        }
        BiDataset dataset = datasetMapper.selectById(datasetId);
        if (dataset == null || !dataset.publishSafeEnabled()) {
            issues.add(String.format("图表「%s」：所用数据集未标记 publish_safe", label));
        }
    }

    private static String chartLabel(String title, String chartId) {
        if (title != null && !title.isBlank()) {
            return title.trim();
        }
        return chartId != null && !chartId.isBlank() ? chartId : "未命名图表";
    }

    private static String chartLabel(BiChart chart) {
        return chartLabel(chart.getTitle(), chart.getId());
    }

    private static String chartTypeLabel(String chartType) {
        return switch (chartType) {
            case "bar" -> "柱状图";
            case "line" -> "折线图";
            case "area" -> "面积图";
            case "pie" -> "饼图";
            case "scatter" -> "散点图";
            case "radar" -> "雷达图";
            case "funnel" -> "漏斗图";
            case "combo" -> "组合图";
            case "gauge" -> "仪表盘";
            case "progress" -> "进度条";
            case "table" -> "表格";
            case "pivot" -> "透视表";
            case "kpi" -> "指标卡";
            case "map" -> "地图";
            case "heatmap" -> "热力图";
            case "wordcloud" -> "词云";
            default -> chartType;
        };
    }

    private JsonNode parseChartConfig(BiChart chart) {
        String json = chart.getConfig();
        if (json == null || json.isBlank()) {
            return support.objectMapper().createObjectNode();
        }
        return chartQuerySupport.parseJson(json);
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
