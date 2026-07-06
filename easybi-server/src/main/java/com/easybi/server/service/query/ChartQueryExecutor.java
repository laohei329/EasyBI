package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryRequest;
import com.easybi.query.ChartQueryResult;
import com.easybi.query.QueryEngine;
import com.easybi.server.config.QueryProperties;
import com.easybi.server.entity.BiDataSource;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.ResourceGuard;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.ChartConfigValidationService;
import com.easybi.server.service.DataSourceConfigHelper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.util.Set;

/** 单图查询执行（需登录 + 数据集/数据源 ACL）。 */
@Service
public class ChartQueryExecutor {

    private final QueryEngine queryEngine;
    private final DataSourceConfigHelper configHelper;
    private final ObjectMapper objectMapper;
    private final ChartConfigValidationService chartConfigValidation;
    private final ResourceAccessService resourceAccessService;
    private final UserContextService userContextService;
    private final ResourceGuard resourceGuard;
    private final QueryProperties queryProperties;
    private final QueryConcurrencyLimiter concurrencyLimiter;
    private final ChartQuerySupport chartQuerySupport;

    public ChartQueryExecutor(QueryEngine queryEngine,
                              DataSourceConfigHelper configHelper,
                              ObjectMapper objectMapper,
                              ChartConfigValidationService chartConfigValidation,
                              ResourceAccessService resourceAccessService,
                              UserContextService userContextService,
                              ResourceGuard resourceGuard,
                              QueryProperties queryProperties,
                              QueryConcurrencyLimiter concurrencyLimiter,
                              ChartQuerySupport chartQuerySupport) {
        this.queryEngine = queryEngine;
        this.configHelper = configHelper;
        this.objectMapper = objectMapper;
        this.chartConfigValidation = chartConfigValidation;
        this.resourceAccessService = resourceAccessService;
        this.userContextService = userContextService;
        this.resourceGuard = resourceGuard;
        this.queryProperties = queryProperties;
        this.concurrencyLimiter = concurrencyLimiter;
        this.chartQuerySupport = chartQuerySupport;
    }

    public ChartQueryResult execute(ChartQueryRequest request) {
        BiDataset dataset = resourceGuard.requireDataset(request.datasetId());
        resourceAccessService.requireDatasetView(request.datasetId());
        resourceAccessService.requireDataSourceView(dataset.getSourceId(), request.datasetId());
        String userId = userContextService.currentUserId();
        BiDataSource source = resourceGuard.requireDataSource(dataset.getSourceId());
        Set<String> allowedFields = chartConfigValidation.validateAndGetAllowed(
                request.datasetId(), request.chartType(), request.chartConfig());
        return runQuery(
                request,
                dataset,
                source,
                userId,
                allowedFields,
                userContextService.currentDataScope(),
                userContextService.skipRowLevel());
    }

    private ChartQueryResult runQuery(ChartQueryRequest request,
                                      BiDataset dataset,
                                      BiDataSource source,
                                      String userId,
                                      Set<String> allowedFields,
                                      JsonNode dataScope,
                                      boolean skipRowLevel) {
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
                        userId,
                        allowedFields,
                        dataScope,
                        skipRowLevel,
                        resolveChartRowLimit(dataset));
                chartQuerySupport.auditQuery(userId, request, result, null);
                return result;
            });
        } catch (BizException e) {
            chartQuerySupport.auditQuery(userId, request, null, e.getMessage());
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
