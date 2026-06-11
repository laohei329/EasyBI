package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.dto.RuntimeFilterDto;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.TenantGuard;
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
    private final TenantGuard tenantGuard;
    private final ChartQuerySupport chartQuerySupport;
    private final ChartQueryExecutor chartQueryExecutor;

    public ChartQueryService(BiChartMapper chartMapper,
                             ChartConfigFilterMerger filterMerger,
                             DashboardAccessPolicy dashboardAccessPolicy,
                             ResourceAccessService resourceAccessService,
                             TenantGuard tenantGuard,
                             ChartQuerySupport chartQuerySupport,
                             ChartQueryExecutor chartQueryExecutor) {
        this.chartMapper = chartMapper;
        this.filterMerger = filterMerger;
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.resourceAccessService = resourceAccessService;
        this.tenantGuard = tenantGuard;
        this.chartQuerySupport = chartQuerySupport;
        this.chartQueryExecutor = chartQueryExecutor;
    }

    public ChartQueryResult queryChart(String chartId, JsonNode configOverride, List<RuntimeFilterDto> runtimeFilters) {
        return queryChartExport(chartId, configOverride, runtimeFilters, null, null);
    }

    public ChartQueryResult queryChartExport(
            String chartId,
            JsonNode configOverride,
            List<RuntimeFilterDto> runtimeFilters,
            Map<String, List<RuntimeFilterDto>> chartFilters,
            Map<String, JsonNode> chartConfigOverrides) {
        BiChart chart = validateChartExportAccess(chartId);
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
        resourceAccessService.requireDatasetView(datasetId);
        tenantGuard.requireDataset(datasetId);
        String resolvedType = chartType;
        if (chartConfig.has("chartType") && !chartConfig.get("chartType").asText().isBlank()) {
            resolvedType = chartConfig.get("chartType").asText();
        }
        JsonNode config = filterMerger.merge(chartConfig, runtimeFilters);
        String resultChartId = (chartId != null && !chartId.isBlank()) ? chartId : "preview";
        return chartQueryExecutor.execute(
                chartQuerySupport.buildRequest(resultChartId, datasetId, resolvedType, config));
    }
}
