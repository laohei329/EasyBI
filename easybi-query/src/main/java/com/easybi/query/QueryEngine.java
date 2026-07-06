package com.easybi.query;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.AdapterFactory;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import com.easybi.metadata.adapter.model.QueryOptions;
import com.easybi.metadata.adapter.model.QueryResult;
import com.easybi.metadata.adapter.pool.ConnectionPoolManager;
import com.easybi.metadata.adapter.pool.PooledConnection;
import com.easybi.query.cache.CacheKeyGenerator;
import com.easybi.query.cache.NoOpQueryCacheCoherency;
import com.easybi.query.cache.QueryCache;
import com.easybi.query.cache.QueryCacheCoherency;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * 图表查询引擎管道（含行级权限与 L2 缓存）。
 */
public class QueryEngine {

    private static final Logger log = LoggerFactory.getLogger(QueryEngine.class);

    private final BaseSqlResolver baseSqlResolver;
    private final ChartSQLBuilder sqlBuilder;
    private final SQLDialectResolver dialectResolver;
    private final PermissionGuard permissionGuard;
    private final AdapterFactory adapterFactory;
    private final ConnectionPoolManager poolManager;
    private final QueryCache queryCache;
    private final QueryCacheCoherency cacheCoherency;
    private final ObjectMapper objectMapper;

    public QueryEngine(BaseSqlResolver baseSqlResolver,
                       ChartSQLBuilder sqlBuilder,
                       SQLDialectResolver dialectResolver,
                       PermissionGuard permissionGuard,
                       AdapterFactory adapterFactory,
                       ConnectionPoolManager poolManager,
                       QueryCache queryCache,
                       ObjectMapper objectMapper) {
        this(baseSqlResolver, sqlBuilder, dialectResolver, permissionGuard,
                adapterFactory, poolManager, queryCache, NoOpQueryCacheCoherency.INSTANCE, objectMapper);
    }

    public QueryEngine(BaseSqlResolver baseSqlResolver,
                       ChartSQLBuilder sqlBuilder,
                       SQLDialectResolver dialectResolver,
                       PermissionGuard permissionGuard,
                       AdapterFactory adapterFactory,
                       ConnectionPoolManager poolManager,
                       QueryCache queryCache,
                       QueryCacheCoherency cacheCoherency,
                       ObjectMapper objectMapper) {
        this.baseSqlResolver = baseSqlResolver;
        this.sqlBuilder = sqlBuilder;
        this.dialectResolver = dialectResolver;
        this.permissionGuard = permissionGuard;
        this.adapterFactory = adapterFactory;
        this.poolManager = poolManager;
        this.queryCache = queryCache;
        this.cacheCoherency = cacheCoherency != null ? cacheCoherency : NoOpQueryCacheCoherency.INSTANCE;
        this.objectMapper = objectMapper;
    }

    public ChartQueryResult execute(ChartQueryRequest request,
                                    String datasetType,
                                    JsonNode queryConfig,
                                    ConnectionConfig connectionConfig,
                                    String sourceId,
                                    int cacheTtl,
                                    String userId,
                                    Set<String> allowedFieldNames) {
        return execute(request, datasetType, queryConfig, List.of(), connectionConfig, sourceId,
                cacheTtl, userId, allowedFieldNames, null, false);
    }

    public ChartQueryResult execute(ChartQueryRequest request,
                                    String datasetType,
                                    JsonNode queryConfig,
                                    List<JoinRelation> joinRelations,
                                    ConnectionConfig connectionConfig,
                                    String sourceId,
                                    int cacheTtl,
                                    String userId,
                                    Set<String> allowedFieldNames,
                                    JsonNode dataScope,
                                    boolean skipRowLevel) {
        return executeResolvedBase(request, resolveBaseSql(request.datasetId(), datasetType, queryConfig, joinRelations),
                connectionConfig, sourceId, cacheTtl, userId, allowedFieldNames, dataScope, skipRowLevel, null);
    }

    public ChartQueryResult executeResolvedBase(ChartQueryRequest request,
                                              String baseSql,
                                              ConnectionConfig connectionConfig,
                                              String sourceId,
                                              int cacheTtl,
                                              String userId,
                                              Set<String> allowedFieldNames,
                                              JsonNode dataScope,
                                              boolean skipRowLevel) {
        return executeResolvedBase(request, baseSql, connectionConfig, sourceId, cacheTtl,
                userId, allowedFieldNames, dataScope, skipRowLevel, null);
    }

    public ChartQueryResult executeResolvedBase(ChartQueryRequest request,
                                              String baseSql,
                                              ConnectionConfig connectionConfig,
                                              String sourceId,
                                              int cacheTtl,
                                              String userId,
                                              Set<String> allowedFieldNames,
                                              JsonNode dataScope,
                                              boolean skipRowLevel,
                                              Integer datasetRowLimit) {
        String scopeHash = RowLevelSqlBuilder.hashScope(dataScope, objectMapper);
        String baseSqlHash = CacheKeyGenerator.hashBaseSql(baseSql);
        int effectiveRowLimit = datasetRowLimit != null && datasetRowLimit > 0
                ? datasetRowLimit
                : ChartSQLBuilder.DEFAULT_CHART_ROW_LIMIT;
        String cacheKey = CacheKeyGenerator.generate(
                request, userId, scopeHash, baseSqlHash, skipRowLevel, effectiveRowLimit, objectMapper);
        QueryCacheCoherency.Snapshot coherencySnapshot = cacheCoherency.capture(request.datasetId(), userId);
        Optional<ChartQueryResult> cached = queryCache.get(cacheKey, ChartQueryResult.class);
        if (cached.isPresent()) {
            ChartQueryResult hit = cached.get();
            log.info("Query cache hit: {}", cacheKey);
            return ChartQueryResult.success(
                    request.chartId(),
                    hit.columns(),
                    hit.rows(),
                    hit.queryTimeMs(),
                    true,
                    null,
                    hit.rowLimit(),
                    hit.truncated());
        }

        List<String> rowLevel = permissionGuard.resolveRowLevelConditions(
                dataScope, allowedFieldNames, skipRowLevel);

        var sqlDialect = connectionConfig.effectiveSqlDialect();
        int probeRowLimit = effectiveRowLimit + 1;
        String sql = sqlBuilder.build(baseSql, request.chartConfig(), request.chartType(),
                allowedFieldNames, rowLevel, sqlDialect, probeRowLimit);
        sql = dialectResolver.resolve(sql, sqlDialect);
        if (datasetRowLimit != null && datasetRowLimit > 0) {
            sql = SqlDialectSupport.enforceMaxRowLimit(sql, sqlDialect, probeRowLimit);
        }
        SqlExecutionGuard.validateForExecution(sql);

        long start = System.currentTimeMillis();
        QueryResult raw;
        PooledConnection conn = poolManager.borrow(sourceId, connectionConfig);
        try {
            raw = adapterFactory.getAdapter(connectionConfig.sourceType())
                    .executeQuery(conn, sql, QueryOptions.forQuery(connectionConfig));
        } finally {
            try {
                conn.close();
            } catch (java.sql.SQLException ignored) {
                //归还连接池
            }
        }
        long elapsed = System.currentTimeMillis() - start;

        List<Map<String, Object>> rows = raw.rows() != null
                ? new ArrayList<>(raw.rows())
                : List.of();
        boolean truncated = rows.size() > effectiveRowLimit;
        if (truncated) {
            rows = new ArrayList<>(rows.subList(0, effectiveRowLimit));
        }
        ChartQueryResult result = ChartQueryResult.success(
                request.chartId(), raw.columns(), rows, elapsed, false, sql,
                effectiveRowLimit, truncated);

        if (cacheTtl > 0
                && cacheCoherency.stillValid(coherencySnapshot, request.datasetId(), userId)) {
            queryCache.put(cacheKey, result, cacheTtl);
        } else if (cacheTtl > 0) {
            log.info("Query cache put skipped (generation changed): {}", cacheKey);
        }
        log.info("Query executed in {}ms, cacheKey={}", elapsed, cacheKey);
        return result;
    }

    private String resolveBaseSql(String datasetId,
                                  String datasetType,
                                  JsonNode queryConfig,
                                  List<JoinRelation> joinRelations) {
        return baseSqlResolver.resolve(datasetId, datasetType, queryConfig, joinRelations, null);
    }
}
