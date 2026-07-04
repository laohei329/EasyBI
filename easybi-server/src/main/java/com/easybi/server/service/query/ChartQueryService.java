package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.dto.RuntimeFilterDto;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.ResourceGuard;
import com.easybi.server.service.ChartConfigFilterMerger;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

/** 单图查询：预览、导出、已保存图表。 */
@Service
public class ChartQueryService {

    private final BiChartMapper chartMapper;
    private final ChartConfigFilterMerger filterMerger;
    private final DashboardAccessPolicy dashboardAccessPolicy;
    private final ResourceAccessService resourceAccessService;
    private final ResourceGuard resourceGuard;
    private final ChartQuerySupport chartQuerySupport;
    private final ChartQueryExecutor chartQueryExecutor;

    public ChartQueryService(BiChartMapper chartMapper,
                             ChartConfigFilterMerger filterMerger,
                             DashboardAccessPolicy dashboardAccessPolicy,
                             ResourceAccessService resourceAccessService,
                             ResourceGuard resourceGuard,
                             ChartQuerySupport chartQuerySupport,
                             ChartQueryExecutor chartQueryExecutor) {
        this.chartMapper = chartMapper;
        this.filterMerger = filterMerger;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.resourceAccessService = resourceAccessService;
        this.resourceGuard = resourceGuard;
        this.chartQuerySupport = chartQuerySupport;
        this.chartQueryExecutor = chartQueryExecutor;
    }

    public ChartQueryResult queryChart(String chartId, JsonNode configOverride, List<RuntimeFilterDto> runtimeFilters) {
        if (requiresConfigOverrideManage(configOverride)) {
            requireChartDashboardManage(chartId);
        }
        return queryChartExport(chartId, configOverride, runtimeFilters, null, null);
    }

    public ChartQueryResult queryChartExport(
            String chartId,
            JsonNode configOverride,
            List<RuntimeFilterDto> runtimeFilters,
            Map<String, List<RuntimeFilterDto>> chartFilters,
            Map<String, JsonNode> chartConfigOverrides) {
        BiChart chart = validateChartExportAccess(chartId);
        if (requiresConfigOverrideManage(configOverride)
                || (chartConfigOverrides != null && !chartConfigOverrides.isEmpty())) {
            dashboardAccessPolicy.requireEdit(chart.getDashboardId());
        }
        JsonNode config = chartQuerySupport.resolveExportChartConfig(chart, configOverride, chartConfigOverrides);
        String chartType = chart.getChartType();
        if (config.has("chartType") && !config.get("chartType").asText().isBlank()) {
            chartType = config.get("chartType").asText();
        }
        List<RuntimeFilterDto> perChart = filterMerger.filtersForChart(chart.getId(), runtimeFilters, chartFilters);
        config = filterMerger.merge(config, perChart);
        return chartQueryExecutor.execute(
                chartQuerySupport.buildRequest(chart.getId(), chart.getDatasetId(), chartType, config));
    }

    public BiChart validateChartExportAccess(String chartId) {
        BiChart chart = chartMapper.selectById(chartId);
        if (chart == null) {
            throw new BizException(404, "Chart not found");
        }
        dashboardAccessPolicy.requireChartAccess(chart);
        if (chart.getDatasetId() == null || chart.getDatasetId().isBlank()) {
            throw new BizException(400, "Chart has no dataset");
        }
        resourceAccessService.requireDatasetView(chart.getDatasetId());
        return chart;
    }

    public ChartQueryResult queryChartPreview(
            String chartId,
            String datasetId,
            String chartType,
            JsonNode chartConfig,
            List<RuntimeFilterDto> runtimeFilters) {
        if (chartConfig == null || chartConfig.isNull()) {
            throw new BizException(400, "chartConfig required for preview");
        }
        String resultChartId = resolvePreviewChartId(chartId, datasetId);
        if (chartId != null && !chartId.isBlank()) {
            BiChart chart = chartMapper.selectById(chartId);
            if (chart != null && chart.getDashboardId() != null && !chart.getDashboardId().isBlank()) {
                dashboardAccessPolicy.requireEdit(chart.getDashboardId());
            }
        }
        String resolvedType = chartType;
        if (chartConfig.has("chartType") && !chartConfig.get("chartType").asText().isBlank()) {
            resolvedType = chartConfig.get("chartType").asText();
        }
        JsonNode config = filterMerger.merge(chartConfig, runtimeFilters);
        return chartQueryExecutor.execute(
                chartQuerySupport.buildRequest(resultChartId, datasetId, resolvedType, config));
    }

    /**
     * 草稿预览无 chartId 时仅校验数据集；传入已保存 chartId 时校验图表存在、仪表盘访问权及 datasetId 一致。
     */
    private String resolvePreviewChartId(String chartId, String datasetId) {
        if (chartId == null || chartId.isBlank()) {
            resourceAccessService.requireDatasetEdit(datasetId);
            resourceGuard.requireDataset(datasetId);
            return "preview";
        }
        BiChart chart = chartMapper.selectById(chartId);
        if (chart == null) {
            throw new BizException(404, "Chart not found");
        }
        dashboardAccessPolicy.requireChartAccess(chart);
        if (chart.getDatasetId() == null || chart.getDatasetId().isBlank()) {
            throw new BizException(400, "Chart has no dataset");
        }
        if (!chart.getDatasetId().equals(datasetId)) {
            throw new BizException(400, "datasetId does not match chart");
        }
        resourceAccessService.requireDatasetView(chart.getDatasetId());
        return chartId;
    }

    private static boolean requiresConfigOverrideManage(JsonNode configOverride) {
        return configOverride != null && !configOverride.isNull();
    }

    private void requireChartDashboardManage(String chartId) {
        BiChart chart = chartMapper.selectById(chartId);
        if (chart == null) {
            throw new BizException(404, "Chart not found");
        }
        if (chart.getDashboardId() == null || chart.getDashboardId().isBlank()) {
            throw new BizException(400, "Chart has no dashboard");
        }
        dashboardAccessPolicy.requireEdit(chart.getDashboardId());
    }
}
