package com.easybi.query;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.AdapterFactory;
import com.easybi.metadata.adapter.DataSourceAdapter;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import com.easybi.metadata.adapter.model.QueryOptions;
import com.easybi.metadata.adapter.model.QueryResult;
import com.easybi.metadata.adapter.pool.ConnectionPoolManager;
import com.easybi.metadata.adapter.pool.PooledConnection;
import com.easybi.query.cache.QueryCache;
import com.easybi.query.cache.QueryCacheCoherency;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class QueryEngineTest {

    @Mock
    BaseSqlResolver baseSqlResolver;
    @Mock
    ChartSQLBuilder sqlBuilder;
    @Mock
    SQLDialectResolver dialectResolver;
    @Mock
    PermissionGuard permissionGuard;
    @Mock
    AdapterFactory adapterFactory;
    @Mock
    ConnectionPoolManager poolManager;
    @Mock
    QueryCache queryCache;
    @Mock
    QueryCacheCoherency cacheCoherency;
    @Mock
    DataSourceAdapter dataSourceAdapter;
    @Mock
    PooledConnection pooledConnection;

    ObjectMapper objectMapper = new ObjectMapper();
    QueryEngine queryEngine;

    @BeforeEach
    void setUp() {
        queryEngine = new QueryEngine(
                baseSqlResolver, sqlBuilder, dialectResolver, permissionGuard,
                adapterFactory, poolManager, queryCache, cacheCoherency, objectMapper);
    }

    @Test
    void executeResolvedBase_cacheHit_skipsDatabase() throws Exception {
        ObjectNode config = objectMapper.createObjectNode().put("chartType", "bar");
        ChartQueryRequest request = new ChartQueryRequest("c1", "ds-1", "bar", config);
        ChartQueryResult cached = ChartQueryResult.success("c1", List.of("x"), List.of(Map.of("x", 1)), 5, true);

        when(queryCache.get(anyString(), eq(ChartQueryResult.class))).thenReturn(Optional.of(cached));

        ChartQueryResult result = queryEngine.executeResolvedBase(
                request,
                "SELECT 1",
                new ConnectionConfig(DataSourceType.MYSQL, "localhost", 3306, "db", "u", "p", null, 1, 30_000, null, null, null),
                "src-1",
                60,
                "user-1",
                Set.of("x"),
                null,
                false);

        assertTrue(result.cacheHit());
        assertEquals("c1", result.chartId());
        verify(poolManager, never()).borrow(anyString(), any());
    }

    @Test
    void executeResolvedBase_cacheMiss_executesAndStores() throws Exception {
        ObjectNode config = objectMapper.createObjectNode().put("chartType", "bar");
        ChartQueryRequest request = new ChartQueryRequest("c1", "ds-1", "bar", config);
        ConnectionConfig conn = new ConnectionConfig(
                DataSourceType.MYSQL, "localhost", 3306, "db", "u", "p", null, 1, 30_000, null, null, null);

        when(queryCache.get(anyString(), eq(ChartQueryResult.class))).thenReturn(Optional.empty());
        when(cacheCoherency.capture(eq("ds-1"), eq("user-1")))
                .thenReturn(new QueryCacheCoherency.Snapshot(0, 0, 0));
        when(cacheCoherency.stillValid(any(), eq("ds-1"), eq("user-1"))).thenReturn(true);
        when(permissionGuard.resolveRowLevelConditions(any(), any(), eq(false))).thenReturn(List.of());
        when(sqlBuilder.build(anyString(), any(), eq("bar"), any(), any(), any(), eq(1001))).thenReturn("SELECT x FROM t");
        when(dialectResolver.resolve(anyString(), any())).thenReturn("SELECT x FROM t");
        when(poolManager.borrow(eq("src-1"), any())).thenReturn(pooledConnection);
        when(adapterFactory.getAdapter(DataSourceType.MYSQL)).thenReturn(dataSourceAdapter);
        when(dataSourceAdapter.executeQuery(eq(pooledConnection), anyString(), any(QueryOptions.class)))
                .thenReturn(new QueryResult(List.of("x"), List.of(Map.of("x", 2)), 1L));

        ChartQueryResult result = queryEngine.executeResolvedBase(
                request,
                "SELECT x FROM t",
                conn,
                "src-1",
                60,
                "user-1",
                Set.of("x"),
                null,
                false);

        assertTrue(!result.cacheHit());
        assertEquals(1, result.rows().size());
        assertEquals(1, result.rowCount());
        assertEquals(1000, result.rowLimit());
        assertTrue(!result.truncated());
        verify(queryCache).put(anyString(), any(ChartQueryResult.class), eq(60));
    }

    @Test
    void executeResolvedBase_generationChanged_skipsCachePut() throws Exception {
        ObjectNode config = objectMapper.createObjectNode().put("chartType", "bar");
        ChartQueryRequest request = new ChartQueryRequest("c1", "ds-1", "bar", config);
        ConnectionConfig conn = new ConnectionConfig(
                DataSourceType.MYSQL, "localhost", 3306, "db", "u", "p", null, 1, 30_000, null, null, null);

        when(queryCache.get(anyString(), eq(ChartQueryResult.class))).thenReturn(Optional.empty());
        when(cacheCoherency.capture(eq("ds-1"), eq("user-1")))
                .thenReturn(new QueryCacheCoherency.Snapshot(1, 1, 1));
        when(cacheCoherency.stillValid(any(), eq("ds-1"), eq("user-1"))).thenReturn(false);
        when(permissionGuard.resolveRowLevelConditions(any(), any(), eq(false))).thenReturn(List.of());
        when(sqlBuilder.build(anyString(), any(), eq("bar"), any(), any(), any(), eq(1001))).thenReturn("SELECT x FROM t");
        when(dialectResolver.resolve(anyString(), any())).thenReturn("SELECT x FROM t");
        when(poolManager.borrow(eq("src-1"), any())).thenReturn(pooledConnection);
        when(adapterFactory.getAdapter(DataSourceType.MYSQL)).thenReturn(dataSourceAdapter);
        when(dataSourceAdapter.executeQuery(eq(pooledConnection), anyString(), any(QueryOptions.class)))
                .thenReturn(new QueryResult(List.of("x"), List.of(Map.of("x", 2)), 1L));

        queryEngine.executeResolvedBase(
                request,
                "SELECT x FROM t",
                conn,
                "src-1",
                60,
                "user-1",
                Set.of("x"),
                null,
                false);

        verify(queryCache, never()).put(anyString(), any(ChartQueryResult.class), eq(60));
    }

    @Test
    void executeResolvedBase_truncatesOnlyWhenProbeReturnsExtraRow() throws Exception {
        ObjectNode config = objectMapper.createObjectNode().put("chartType", "bar");
        ChartQueryRequest request = new ChartQueryRequest("c1", "ds-1", "bar", config);
        ConnectionConfig conn = new ConnectionConfig(
                DataSourceType.MYSQL, "localhost", 3306, "db", "u", "p", null, 1, 30_000, null, null, null);

        when(queryCache.get(anyString(), eq(ChartQueryResult.class))).thenReturn(Optional.empty());
        when(cacheCoherency.capture(eq("ds-1"), eq("user-1")))
                .thenReturn(new QueryCacheCoherency.Snapshot(0, 0, 0));
        when(permissionGuard.resolveRowLevelConditions(any(), any(), eq(false))).thenReturn(List.of());
        when(sqlBuilder.build(anyString(), any(), eq("bar"), any(), any(), any(), eq(3))).thenReturn("SELECT x FROM t");
        when(dialectResolver.resolve(anyString(), any())).thenReturn("SELECT x FROM t");
        when(poolManager.borrow(eq("src-1"), any())).thenReturn(pooledConnection);
        when(adapterFactory.getAdapter(DataSourceType.MYSQL)).thenReturn(dataSourceAdapter);
        when(dataSourceAdapter.executeQuery(eq(pooledConnection), anyString(), any(QueryOptions.class)))
                .thenReturn(new QueryResult(
                        List.of("x"),
                        List.of(Map.of("x", 1), Map.of("x", 2), Map.of("x", 3)),
                        1L));

        ChartQueryResult result = queryEngine.executeResolvedBase(
                request,
                "SELECT x FROM t",
                conn,
                "src-1",
                0,
                "user-1",
                Set.of("x"),
                null,
                false,
                2);

        assertEquals(2, result.rowCount());
        assertTrue(result.truncated());
        assertEquals(2, result.rowLimit());
    }
}
