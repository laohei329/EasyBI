package com.easybi.server.controller;

import com.easybi.common.result.R;
import com.easybi.server.dto.FieldValuesResult;
import com.easybi.server.dto.PublicDashboardDetailResponse;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.service.DatasetService;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.RequestRateLimiter;
import com.easybi.server.service.dashboard.DashboardCrudService;
import com.easybi.server.service.query.DashboardScopeRequestParser;
import com.easybi.server.service.query.PublishedDashboardQueryService;
import com.easybi.server.security.ClientIpResolver;
import com.easybi.server.security.PublishedDashboardRequestContext;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/public/dashboards")
public class PublicDashboardController {

    private final DashboardCrudService crudService;
    private final PublishedDashboardQueryService publishedDashboardQueryService;
    private final PublishedDashboardAccess publishedDashboardAccess;
    private final RequestRateLimiter requestRateLimiter;
    private final ClientIpResolver clientIpResolver;
    private final DatasetService datasetService;
    private final ObjectMapper objectMapper;

    public PublicDashboardController(DashboardCrudService crudService,
                                     PublishedDashboardQueryService publishedDashboardQueryService,
                                     PublishedDashboardAccess publishedDashboardAccess,
                                     RequestRateLimiter requestRateLimiter,
                                     ClientIpResolver clientIpResolver,
                                     DatasetService datasetService,
                                     ObjectMapper objectMapper) {
        this.crudService = crudService;
        this.publishedDashboardQueryService = publishedDashboardQueryService;
        this.publishedDashboardAccess = publishedDashboardAccess;
        this.requestRateLimiter = requestRateLimiter;
        this.clientIpResolver = clientIpResolver;
        this.datasetService = datasetService;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/{publishToken}")
    public R<PublicDashboardDetailResponse> get(@PathVariable String publishToken,
                                          HttpServletRequest httpRequest) {
        String clientKey = clientIpResolver.resolve(httpRequest) + ":" + publishToken;
        requestRateLimiter.checkPublicMetadataAllowed(clientKey);
        String clientIp = clientIpResolver.resolve(httpRequest);
        BiDashboard dashboard = publishedDashboardAccess.requireByPublishToken(publishToken, clientIp);
        PublishedDashboardRequestContext.bind(httpRequest, dashboard.getId());
        publishedDashboardQueryService.requirePublishedMetadataAccess(dashboard);
        return R.ok(crudService.getPublicDetail(dashboard));
    }

    @GetMapping("/{publishToken}/datasets/{datasetId}/fields/{fieldName}/values")
    public R<FieldValuesResult> fieldValues(
            @PathVariable String publishToken,
            @PathVariable String datasetId,
            @PathVariable String fieldName,
            @RequestParam(value = "parentField", required = false) String parentField,
            @RequestParam(value = "cascadeField", required = false) String cascadeField,
            @RequestParam(value = "cascadeValue", required = false) String cascadeValue,
            @RequestParam(value = "cascadeValues", required = false) List<String> cascadeValues,
            @RequestParam(value = "limit", required = false) Integer limit,
            @RequestParam(value = "tabActiveKeys", required = false) String tabActiveKeysJson,
            @RequestParam(value = "viewportWidth", required = false) Integer viewportWidth,
            @RequestParam(value = "layoutMode", required = false) String layoutMode,
            HttpServletRequest httpRequest) {
        String clientKey = clientIpResolver.resolve(httpRequest) + ":" + publishToken;
        requestRateLimiter.checkPublicMetadataAllowed(clientKey);
        String clientIp = clientIpResolver.resolve(httpRequest);
        BiDashboard dashboard = publishedDashboardAccess.requireByPublishToken(publishToken, clientIp);
        PublishedDashboardRequestContext.bind(httpRequest, dashboard.getId());
        publishedDashboardQueryService.requirePublishedMetadataAccess(dashboard);
        Map<String, String> tabActiveKeys =
                DashboardScopeRequestParser.parseTabActiveKeys(objectMapper, tabActiveKeysJson);
        return R.ok(datasetService.listFieldValuesForPublishedDashboard(
                dashboard, datasetId, fieldName, parentField,
                cascadeField, cascadeValue, cascadeValues, limit,
                tabActiveKeys, viewportWidth, layoutMode));
    }
}
