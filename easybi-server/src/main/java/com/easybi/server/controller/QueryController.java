package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.dto.ChartPreviewRequest;
import com.easybi.server.dto.ChartQueryApiRequest;
import com.easybi.server.dto.DashboardQueryRequest;
import com.easybi.server.security.RequirePermission;
import com.easybi.server.service.query.ChartQueryService;
import com.easybi.server.service.query.DashboardQueryService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/query")
public class QueryController {

    private final ChartQueryService chartQueryService;
    private final DashboardQueryService dashboardQueryService;

    public QueryController(ChartQueryService chartQueryService,
                           DashboardQueryService dashboardQueryService) {
        this.chartQueryService = chartQueryService;
        this.dashboardQueryService = dashboardQueryService;
    }

    /** 资源 edit ACL（chartConfig / overrides）在 Service 层强制，此处仅全局进门。 */
    @PostMapping("/chart")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<ChartQueryResult> queryChart(@Valid @RequestBody ChartQueryApiRequest request,
                                          HttpServletResponse response) {
        ChartQueryResult result = chartQueryService.queryChart(
                request.chartId(), request.chartConfig(), request.runtimeFilters());
        response.setHeader("X-Cache-Hit", String.valueOf(result.cacheHit()));
        return R.ok(result);
    }

    /** 设计器草稿预览：无 chartId 时须 dataset edit；有 chartId 时须 dashboard edit（见 ChartQueryService）。 */
    @PostMapping("/preview")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<ChartQueryResult> queryPreview(@Valid @RequestBody ChartPreviewRequest request,
                                            HttpServletResponse response) {
        ChartQueryResult result = chartQueryService.queryChartPreview(
                request.chartId(),
                request.datasetId(),
                request.chartType(),
                request.chartConfig(),
                request.runtimeFilters());
        response.setHeader("X-Cache-Hit", String.valueOf(result.cacheHit()));
        return R.ok(result);
    }

    @PostMapping("/dashboard/{id}")
    @RequirePermission(Permissions.DASHBOARD_VIEW)
    public R<List<ChartQueryResult>> queryDashboard(@PathVariable("id") String id,
                                                   @Valid @RequestBody(required = false) DashboardQueryRequest body,
                                                   HttpServletResponse response) {
        List<String> widgetIds = body != null ? body.widgetIds() : null;
        List<ChartQueryResult> results = dashboardQueryService.queryDashboard(
                id,
                widgetIds,
                body != null ? body.runtimeFilters() : null,
                body != null ? body.chartFilters() : null,
                body != null ? body.chartConfigOverrides() : null,
                body != null ? body.draftCharts() : null);
        boolean anyHit = results.stream().anyMatch(ChartQueryResult::cacheHit);
        response.setHeader("X-Cache-Hit", String.valueOf(anyHit));
        return R.ok(results);
    }
}
