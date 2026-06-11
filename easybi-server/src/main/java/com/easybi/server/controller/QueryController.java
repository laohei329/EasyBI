package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.dto.ChartPreviewRequest;
import com.easybi.server.dto.ChartQueryApiRequest;
import com.easybi.server.dto.DashboardQueryRequest;
import com.easybi.server.security.PermissionChecker;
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
    private final PermissionChecker permissionChecker;

    public QueryController(ChartQueryService chartQueryService,
                           DashboardQueryService dashboardQueryService,
                           PermissionChecker permissionChecker) {
        this.chartQueryService = chartQueryService;
        this.dashboardQueryService = dashboardQueryService;
        this.permissionChecker = permissionChecker;
    }

    @PostMapping("/chart")
    public R<ChartQueryResult> queryChart(@Valid @RequestBody ChartQueryApiRequest request,
                                          HttpServletResponse response) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_VIEW);
        if (request.chartConfig() != null && !request.chartConfig().isNull()) {
            permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        }
        ChartQueryResult result = chartQueryService.queryChart(
                request.chartId(), request.chartConfig(), request.runtimeFilters());
        response.setHeader("X-Cache-Hit", String.valueOf(result.cacheHit()));
        return R.ok(result);
    }

    @PostMapping("/preview")
    public R<ChartQueryResult> queryPreview(@Valid @RequestBody ChartPreviewRequest request,
                                            HttpServletResponse response) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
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
    public R<List<ChartQueryResult>> queryDashboard(@PathVariable("id") String id,
                                                   @RequestBody(required = false) DashboardQueryRequest body,
                                                   HttpServletResponse response) {
        permissionChecker.requirePermission(Permissions.DASHBOARD_VIEW);
        if (body != null && body.chartConfigOverrides() != null && !body.chartConfigOverrides().isEmpty()) {
            permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        }
        if (body != null && body.draftCharts() != null && !body.draftCharts().isEmpty()) {
            permissionChecker.requirePermission(Permissions.DASHBOARD_MANAGE);
        }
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
