package com.easybi.server.controller;

import com.easybi.common.result.R;
import com.easybi.server.dto.PublicDashboardDetailResponse;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.RequestRateLimiter;
import com.easybi.server.service.dashboard.DashboardCrudService;
import com.easybi.server.service.query.PublishedDashboardQueryService;
import com.easybi.server.security.ClientIpResolver;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/dashboards")
public class PublicDashboardController {

    private final DashboardCrudService crudService;
    private final PublishedDashboardQueryService publishedDashboardQueryService;
    private final PublishedDashboardAccess publishedDashboardAccess;
    private final RequestRateLimiter requestRateLimiter;
    private final ClientIpResolver clientIpResolver;

    public PublicDashboardController(DashboardCrudService crudService,
                                     PublishedDashboardQueryService publishedDashboardQueryService,
                                     PublishedDashboardAccess publishedDashboardAccess,
                                     RequestRateLimiter requestRateLimiter,
                                     ClientIpResolver clientIpResolver) {
        this.crudService = crudService;
        this.publishedDashboardQueryService = publishedDashboardQueryService;
        this.publishedDashboardAccess = publishedDashboardAccess;
        this.requestRateLimiter = requestRateLimiter;
        this.clientIpResolver = clientIpResolver;
    }

    @GetMapping("/{publishToken}")
    public R<PublicDashboardDetailResponse> get(@PathVariable String publishToken,
                                          HttpServletRequest httpRequest) {
        String clientKey = clientIpResolver.resolve(httpRequest) + ":" + publishToken;
        requestRateLimiter.checkPublicMetadataAllowed(clientKey);
        String clientIp = clientIpResolver.resolve(httpRequest);
        BiDashboard dashboard = publishedDashboardAccess.requireByPublishToken(publishToken, clientIp);
        publishedDashboardQueryService.requirePublishedMetadataAccess(dashboard);
        return R.ok(crudService.getByPublishToken(publishToken));
    }
}
