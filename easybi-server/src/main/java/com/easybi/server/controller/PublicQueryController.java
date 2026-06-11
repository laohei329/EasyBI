package com.easybi.server.controller;

import com.easybi.common.result.R;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.dto.DashboardQueryRequest;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.RequestRateLimiter;
import com.easybi.server.service.query.PublishedDashboardQueryService;
import com.easybi.server.security.ClientIpResolver;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/public/dashboards")
public class PublicQueryController {

    private final PublishedDashboardQueryService publishedDashboardQueryService;
    private final PublishedDashboardAccess publishedDashboardAccess;
    private final RequestRateLimiter requestRateLimiter;
    private final ClientIpResolver clientIpResolver;

    public PublicQueryController(PublishedDashboardQueryService publishedDashboardQueryService,
                                 PublishedDashboardAccess publishedDashboardAccess,
                                 RequestRateLimiter requestRateLimiter,
                                 ClientIpResolver clientIpResolver) {
        this.publishedDashboardQueryService = publishedDashboardQueryService;
        this.publishedDashboardAccess = publishedDashboardAccess;
        this.requestRateLimiter = requestRateLimiter;
        this.clientIpResolver = clientIpResolver;
    }

    @PostMapping("/{publishToken}/query")
    public R<List<ChartQueryResult>> query(
            @PathVariable String publishToken,
            @Valid @RequestBody(required = false) DashboardQueryRequest body,
            HttpServletRequest httpRequest) {
        String clientKey = clientIpResolver.resolve(httpRequest) + ":" + publishToken;
        requestRateLimiter.checkPublicQueryAllowed(clientKey);
        String clientIp = clientIpResolver.resolve(httpRequest);
        BiDashboard dashboard = publishedDashboardAccess.requireByPublishToken(publishToken, clientIp);
        publishedDashboardQueryService.requirePublishedQueryAuth(dashboard);
        return R.ok(publishedDashboardQueryService.queryPublishedDashboard(
                dashboard,
                body != null ? body.widgetIds() : null,
                body != null ? body.runtimeFilters() : null,
                body != null ? body.chartFilters() : null));
    }
}
