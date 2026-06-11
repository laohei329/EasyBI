package com.easybi.server.service.query;

import com.easybi.common.constants.ChartTypes;
import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryRequest;
import com.easybi.query.ChartQueryResult;
import com.easybi.query.QueryEngine;
import com.easybi.server.config.QueryProperties;
import com.easybi.server.entity.BiDataSource;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.TenantGuard;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.ChartConfigValidationService;
import com.easybi.server.service.DataSourceConfigHelper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.util.Set;

/** 单图查询执行：认证与公开两种模式。 */
@Service
public class ChartQueryExecutor {

    private final QueryEngine queryEngine;
    private final DataSourceConfigHelper configHelper;
    private final ObjectMapper objectMapper;
    private final ChartConfigValidationService chartConfigValidation;
    private final ResourceAccessService resourceAccessService;
    private final UserContextService userContextService;
    private final TenantGuard tenantGuard;
    private final QueryProperties queryProperties;
    private final QueryConcurrencyLimiter concurrencyLimiter;
    private final ChartQuerySupport chartQuerySupport;

    public ChartQueryExecutor(QueryEngine queryEngine,
                              DataSourceConfigHelper configHelper,
                              ObjectMapper objectMapper,
                              ChartConfigValidationService chartConfigValidation,
                              ResourceAccessService resourceAccessService,
                              UserContextService userContextService,
                              TenantGuard tenantGuard,
                              QueryProperties queryProperties,
                              QueryConcurrencyLimiter concurrencyLimiter,
                              ChartQuerySupport chartQuerySupport) {
        this.queryEngine = queryEngine;
        this.configHelper = configHelper;
        this.objectMapper = objectMapper;
        this.chartConfigValidation = chartConfigValidation;
        this.resourceAccessService = resourceAccessService;
        this.userContextService = userContextService;
        this.tenantGuard = tenantGuard;
        this.queryProperties = queryProperties;
        this.concurrencyLimiter = concurrencyLimiter;
        this.chartQuerySupport = chartQuerySupport;
    }

    public ChartQueryResult execute(ChartQueryRequest request) {
        BiDataset dataset = tenantGuard.requireDataset(request.datasetId());
        resourceAccessService.requireDatasetView(request.datasetId());
        String tenantId = userContextService.currentTenantId();
        String userId = userContextService.currentUserId();
        BiDataSource source = tenantGuard.requireDataSource(dataset.getSourceId(), tenantId);
        Set<String> allowedFields = chartConfigValidation.validateAndGetAllowed(
                request.datasetId(), request.chartType(), request.chartConfig());
        return runQuery(
                request,
                dataset,
                source,
                tenantId,
                userId,
                allowedFields,
                userContextService.currentDataScope(),
                userContextService.skipRowLevel(),
                false);
    }

    public ChartQueryResult executePublic(ChartQueryRequest request, String dashboardTenantId) {
        String chartType = request.chartType();
        if (chartType == null || !ChartTypes.PUBLIC_ALLOWED.contains(chartType)) {
            throw new BizException(403, "Chart type not allowed on public dashboards: " + chartType);
        }
        BiDataset dataset = tenantGuard.requireDatasetInTenant(request.datasetId(), dashboardTenantId);
        if (!dataset.publishSafeEnabled()) {
            throw new BizException(403, "Dataset not approved for public access");
        }
        BiDataSource source = tenantGuard.requireDataSource(dataset.getSourceId(), dashboardTenantId);
        Set<String> allowedFields = chartConfigValidation.validateAndGetAllowed(
                request.datasetId(), request.chartType(), request.chartConfig());
        return runQuery(
                request,
                dataset,
                source,
                dashboardTenantId,
                "__public__",
                allowedFields,
                null,
                true,
                true);
    }

    private ChartQueryResult runQuery(ChartQueryRequest request,
                                      BiDataset dataset,
                                      BiDataSource source,
                                      String tenantId,
                                      String userId,
                                      Set<String> allowedFields,
                                      JsonNode dataScope,
                                      boolean skipRowLevel,
                                      boolean publicMode) {
        JsonNode pool = parsePoolConfig(source);
        int maxPool = pool.path("maxPoolSize").asInt(10);
        try {
            return concurrencyLimiter.runWithLimit(source.getId(), maxPool, () -> {
                var conn = configHelper.toConnectionConfig(
                        source.getSourceType(),
                        source.getConfig(),
                        maxPool,
                        pool.path("queryTimeoutMs").asInt(30_000));
                String baseSql = chartQuerySupport.resolveEnrichedBaseSql(dataset);
                ChartQueryResult result = queryEngine.executeResolvedBase(
                        request,
                        baseSql,
                        conn,
                        source.getId(),
                        dataset.getCacheTtl() != null
                                ? dataset.getCacheTtl()
                                : queryProperties.defaultCacheTtlSeconds(),
                        tenantId,
                        userId,
                        allowedFields,
                        dataScope,
                        skipRowLevel,
                        resolveChartRowLimit(dataset));
                chartQuerySupport.auditQuery(tenantId, userId, request, result, null);
                return publicMode ? result.withoutExecutedSql() : result;
            });
        } catch (BizException e) {
            chartQuerySupport.auditQuery(tenantId, userId, request, null, e.getMessage());
            throw e;
        }
    }

    private JsonNode parsePoolConfig(BiDataSource source) {
        try {
            return objectMapper.readTree(source.getPoolConfig() != null ? source.getPoolConfig() : "{}");
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new BizException(500, "Invalid pool configuration JSON");
        }
    }

    /** 图表查询行数上限：数据集 row_limit 与 {@code easybi.query.chart-row-limit} 取较小值。 */
    private int resolveChartRowLimit(BiDataset dataset) {
        int configured = queryProperties.chartRowLimit();
        Integer datasetLimit = dataset.getRowLimit();
        if (datasetLimit == null || datasetLimit <= 0) {
            return configured;
        }
        return Math.min(datasetLimit, configured);
    }
}
