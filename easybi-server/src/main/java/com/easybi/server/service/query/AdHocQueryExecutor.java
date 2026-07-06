package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.metadata.adapter.AdapterFactory;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import com.easybi.metadata.adapter.model.QueryOptions;
import com.easybi.metadata.adapter.model.QueryResult;
import com.easybi.metadata.adapter.pool.ConnectionPoolManager;
import com.easybi.metadata.adapter.pool.PooledConnection;
import com.easybi.query.SqlExecutionGuard;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * 数据集预览 / 字段值等非图表 SQL：统一连接借用、并发限流与适配器执行。
 */
@Component
public class AdHocQueryExecutor {

    private static final Logger log = LoggerFactory.getLogger(AdHocQueryExecutor.class);

    private final AdapterFactory adapterFactory;
    private final ConnectionPoolManager poolManager;
    private final QueryConcurrencyLimiter concurrencyLimiter;

    public AdHocQueryExecutor(AdapterFactory adapterFactory,
                              ConnectionPoolManager poolManager,
                              QueryConcurrencyLimiter concurrencyLimiter) {
        this.adapterFactory = adapterFactory;
        this.poolManager = poolManager;
        this.concurrencyLimiter = concurrencyLimiter;
    }

    public QueryResult execute(String sourceId, ConnectionConfig conn, String sql, QueryOptions options) {
        return concurrencyLimiter.runWithLimit(sourceId, conn.effectiveMaxPoolSize(), () ->
                doExecute(sourceId, conn, sql, options));
    }

    private QueryResult doExecute(String sourceId, ConnectionConfig conn, String sql, QueryOptions options) {
        SqlExecutionGuard.validateForExecution(sql);
        try (PooledConnection pooled = poolManager.borrow(sourceId, conn)) {
            return adapterFactory.getAdapter(conn.sourceType()).executeQuery(pooled, sql, options);
        } catch (BizException e) {
            throw e;
        } catch (Exception e) {
            log.warn("Ad-hoc query failed for source {}: {}", sourceId, e.getMessage());
            throw new BizException(502, "Query failed: "
                    + com.easybi.server.config.ApiErrorSanitizer.sanitize(e.getMessage()));
        }
    }
}
