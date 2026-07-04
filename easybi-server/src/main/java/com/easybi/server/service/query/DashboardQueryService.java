package com.easybi.server.service.query;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryRequest;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.config.DashboardQueryConfiguration;
import com.easybi.server.dto.DraftChartQueryDto;
import com.easybi.server.dto.RuntimeFilterDto;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.ChartConfigFilterMerger;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;

/** 仪表盘批量查询（认证路径 + 批量执行引擎）。 */
@Service
public class DashboardQueryService {

    private static final Logger log = LoggerFactory.getLogger(DashboardQueryService.class);

    private final BiChartMapper chartMapper;
    private final ObjectMapper objectMapper;
    private final ChartConfigFilterMerger filterMerger;
    private final DashboardAccessPolicy dashboardAccessPolicy;
    private final UserContextService userContextService;
    private final ChartQuerySupport chartQuerySupport;
    private final ChartQueryExecutor chartQueryExecutor;
    private final ExecutorService dashboardQueryExecutor;

    public DashboardQueryService(BiChartMapper chartMapper,
                                 ObjectMapper objectMapper,
                                 ChartConfigFilterMerger filterMerger,
                                 DashboardAccessPolicy dashboardAccessPolicy,
                                 UserContextService userContextService,
                                 ChartQuerySupport chartQuerySupport,
                                 ChartQueryExecutor chartQueryExecutor,
                                 @Qualifier(DashboardQueryConfiguration.DASHBOARD_QUERY_EXECUTOR)
                                 ExecutorService dashboardQueryExecutor) {
        this.chartMapper = chartMapper;
        this.objectMapper = objectMapper;
        this.filterMerger = filterMerger;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.userContextService = userContextService;
        this.chartQuerySupport = chartQuerySupport;
        this.chartQueryExecutor = chartQueryExecutor;
        this.dashboardQueryExecutor = dashboardQueryExecutor;
    }

    public List<ChartQueryResult> queryDashboard(
            String dashboardId,
            List<String> widgetIds,
            List<RuntimeFilterDto> runtimeFilters,
            Map<String, List<RuntimeFilterDto>> chartFilters,
            Map<String, JsonNode> chartConfigOverrides,
            List<DraftChartQueryDto> draftCharts) {
        dashboardAccessPolicy.requireView(dashboardId);
        requireDesignerQueryManageIfNeeded(dashboardId, chartConfigOverrides, draftCharts);
        return executeBatch(
                dashboardId, widgetIds, runtimeFilters, chartFilters, chartConfigOverrides, draftCharts,
                false);
    }

    public List<ChartQueryResult> executeBatch(
            String dashboardId,
            List<String> widgetIds,
            List<RuntimeFilterDto> runtimeFilters,
            Map<String, List<RuntimeFilterDto>> chartFilters,
            Map<String, JsonNode> chartConfigOverrides,
            List<DraftChartQueryDto> draftCharts,
            boolean publicExecute) {
        if (widgetIds != null && widgetIds.isEmpty()) {
            return List.of();
        }
        List<BiChart> charts = chartMapper.selectList(
                new LambdaQueryWrapper<BiChart>().eq(BiChart::getDashboardId, dashboardId));
        List<ChartQueryResult> results = new ArrayList<>();
        Set<String> queriedChartIds = new HashSet<>();
        boolean explicitWidgetFilter = widgetIds != null;
        String auditUserId = publicExecute ? "__public__" : userContextService.currentUserId();

        List<BiChart> eligible = charts.stream()
                .filter(c -> widgetIds == null || widgetIds.contains(c.getWidgetId()))
                .filter(c -> c.getDatasetId() != null && !c.getDatasetId().isBlank())
                .toList();

        if (eligible.size() > 1 && !publicExecute) {
            SecurityContext securityContext = SecurityContextHolder.getContext();
            List<CompletableFuture<List<ChartQueryResult>>> futures = eligible.stream()
                    .map(chart -> CompletableFuture.supplyAsync(() -> {
                        SecurityContextHolder.setContext(securityContext);
                        try {
                            return executeSavedChart(chart, runtimeFilters, chartFilters, chartConfigOverrides,
                                    publicExecute, explicitWidgetFilter, auditUserId);
                        } finally {
                            SecurityContextHolder.clearContext();
                        }
                    }, dashboardQueryExecutor))
                    .toList();
            for (CompletableFuture<List<ChartQueryResult>> future : futures) {
                List<ChartQueryResult> batch = future.join();
                for (ChartQueryResult result : batch) {
                    results.add(result);
                    queriedChartIds.add(result.chartId());
                }
            }
        } else {
            for (BiChart chart : eligible) {
                for (ChartQueryResult result : executeSavedChart(chart, runtimeFilters, chartFilters,
                        chartConfigOverrides, publicExecute, explicitWidgetFilter, auditUserId)) {
                    results.add(result);
                    queriedChartIds.add(result.chartId());
                }
            }
        }

        if (draftCharts != null) {
            for (DraftChartQueryDto draft : draftCharts) {
                if (queriedChartIds.contains(draft.chartId())) {
                    continue;
                }
                if (widgetIds != null
                        && draft.widgetId() != null
                        && !widgetIds.contains(draft.widgetId())) {
                    continue;
                }
                if (draft.datasetId() == null || draft.datasetId().isBlank()) {
                    continue;
                }
                ChartQueryRequest req = null;
                try {
                    JsonNode config = chartQuerySupport.resolveDraftChartConfig(draft.chartId(), chartConfigOverrides);
                    String chartType = chartQuerySupport.resolveChartType(draft.chartType(), config);
                    List<RuntimeFilterDto> perChart = filterMerger.filtersForChart(
                            draft.chartId(), runtimeFilters, chartFilters);
                    config = filterMerger.merge(config, perChart);
                    req = chartQuerySupport.buildRequest(
                            draft.chartId(), draft.datasetId(), chartType, config);
                    results.add(publicExecute
                            ? chartQueryExecutor.executePublic(req)
                            : chartQueryExecutor.execute(req));
                    queriedChartIds.add(draft.chartId());
                } catch (BizException e) {
                    if (publicExecute && !explicitWidgetFilter && isSkippablePublicChartError(e)) {
                        log.warn("Skip public draft chart {}: {}", draft.chartId(), e.getMessage());
                        continue;
                    }
                    results.add(buildFailureResult(auditUserId,
                            failureRequest(draft, req), e, req != null));
                    queriedChartIds.add(draft.chartId());
                } catch (Exception e) {
                    results.add(buildFailureResult(auditUserId,
                            failureRequest(draft, req), e, req != null));
                    queriedChartIds.add(draft.chartId());
                }
            }
        }
        return results;
    }

    private List<ChartQueryResult> executeSavedChart(
            BiChart chart,
            List<RuntimeFilterDto> runtimeFilters,
            Map<String, List<RuntimeFilterDto>> chartFilters,
            Map<String, JsonNode> chartConfigOverrides,
            boolean publicExecute,
            boolean explicitWidgetFilter,
            String auditUserId) {
        ChartQueryRequest req = null;
        try {
            JsonNode config = chartQuerySupport.resolveChartConfig(chart, chartConfigOverrides);
            String chartType = chartQuerySupport.resolveChartType(chart.getChartType(), config);
            List<RuntimeFilterDto> perChart = filterMerger.filtersForChart(
                    chart.getId(), runtimeFilters, chartFilters);
            config = filterMerger.merge(config, perChart);
            req = chartQuerySupport.buildRequest(chart.getId(), chart.getDatasetId(), chartType, config);
            ChartQueryResult result = publicExecute
                    ? chartQueryExecutor.executePublic(req)
                    : chartQueryExecutor.execute(req);
            return List.of(result);
        } catch (BizException e) {
            if (publicExecute && !explicitWidgetFilter && isSkippablePublicChartError(e)) {
                log.warn("Skip public chart {}: {}", chart.getId(), e.getMessage());
                return List.of();
            }
            return List.of(buildFailureResult(auditUserId,
                    failureRequest(chart, req), e, req != null));
        } catch (Exception e) {
            return List.of(buildFailureResult(auditUserId,
                    failureRequest(chart, req), e, req != null));
        }
    }

    static boolean isSkippablePublicChartError(BizException e) {
        if (e.getCode() != 403 || e.getMessage() == null) {
            return false;
        }
        String msg = e.getMessage();
        return msg.startsWith("Chart type not allowed on public dashboards:")
                || "Dataset not approved for public access".equals(msg);
    }

    private ChartQueryResult buildFailureResult(
            String userId,
            ChartQueryRequest request,
            Exception e,
            boolean alreadyAudited) {
        String message = e instanceof BizException biz ? biz.getMessage() : e.getMessage();
        if (message == null || message.isBlank()) {
            message = "Chart query failed";
        }
        log.warn("Chart query failed for {}: {}", request.chartId(), message);
        if (!alreadyAudited) {
            chartQuerySupport.auditQuery(userId, request, null, message);
        }
        return ChartQueryResult.withError(request.chartId(), message);
    }

    private ChartQueryRequest failureRequest(BiChart chart, ChartQueryRequest req) {
        if (req != null) {
            return req;
        }
        String chartType = chart.getChartType() != null ? chart.getChartType() : "unknown";
        return chartQuerySupport.buildRequest(
                chart.getId(), chart.getDatasetId(), chartType, objectMapper.createObjectNode());
    }

    private ChartQueryRequest failureRequest(DraftChartQueryDto draft, ChartQueryRequest req) {
        if (req != null) {
            return req;
        }
        String chartType = draft.chartType() != null ? draft.chartType() : "unknown";
        return chartQuerySupport.buildRequest(
                draft.chartId(), draft.datasetId(), chartType, objectMapper.createObjectNode());
    }

    private void requireDesignerQueryManageIfNeeded(String dashboardId,
                                                    Map<String, JsonNode> chartConfigOverrides,
                                                    List<DraftChartQueryDto> draftCharts) {
        boolean needsManage = (chartConfigOverrides != null && !chartConfigOverrides.isEmpty())
                || (draftCharts != null && !draftCharts.isEmpty());
        if (needsManage) {
            dashboardAccessPolicy.requireEdit(dashboardId);
        }
    }
}
