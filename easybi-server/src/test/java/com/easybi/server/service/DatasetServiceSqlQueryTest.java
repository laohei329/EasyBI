package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.easybi.common.enums.DataSourceType;
import com.easybi.common.exception.BizException;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import com.easybi.metadata.adapter.model.QueryOptions;
import com.easybi.metadata.adapter.model.QueryResult;
import com.easybi.query.BaseSqlResolver;
import com.easybi.query.PermissionGuard;
import com.easybi.query.SemanticResolver;
import com.easybi.server.config.QueryProperties;
import com.easybi.server.entity.BiDataSource;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.mapper.BiDataSourceMapper;
import com.easybi.server.mapper.BiDatasetFieldMapper;
import com.easybi.server.mapper.BiDatasetMapper;
import com.easybi.server.mapper.BiDatasetRelationMapper;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.query.AdHocQueryExecutor;
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.easybi.server.dto.DatasetRequest;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DatasetServiceSqlQueryTest {

    @Mock
    BiDatasetMapper datasetMapper;
    @Mock
    BiDatasetFieldMapper fieldMapper;
    @Mock
    BiDatasetRelationMapper relationMapper;
    @Mock
    BiChartMapper chartMapper;
    @Mock
    BiDataSourceMapper dataSourceMapper;
    @Mock
    DataSourceConfigHelper configHelper;
    @Mock
    AdHocQueryExecutor adHocQueryExecutor;
    @Mock
    ResourceAccessService resourceAccessService;
    @Mock
    CalculatedFieldService calculatedFieldService;
    @Mock
    ChartConfigValidationService chartConfigValidationService;
    @Mock
    UserContextService userContextService;
    @Mock
    QueryCacheInvalidator queryCacheInvalidator;
    @Mock
    OperationAuditService operationAuditService;

    private DatasetService service;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final QueryProperties queryProperties = new QueryProperties(300, 30, 30_000, 100, 1000, 10_000, 4);

    @BeforeAll
    static void initMybatisPlusEntityCache() {
        var cfg = new MybatisConfiguration();
        var assistant = new MapperBuilderAssistant(cfg, "");
        TableInfoHelper.initTableInfo(assistant, BiDataset.class);
        TableInfoHelper.initTableInfo(assistant, BiDataSource.class);
    }

    @BeforeEach
    void setUp() {
        BaseSqlResolver baseSqlResolver = new BaseSqlResolver(new SemanticResolver(), null);
        service = new DatasetService(
                datasetMapper,
                fieldMapper,
                relationMapper,
                chartMapper,
                dataSourceMapper,
                configHelper,
                baseSqlResolver,
                adHocQueryExecutor,
                objectMapper,
                resourceAccessService,
                calculatedFieldService,
                chartConfigValidationService,
                queryProperties,
                userContextService,
                queryCacheInvalidator,
                operationAuditService,
                new PermissionGuard());
    }

    @Test
    void preview_sqlQuery_executesResolvedSelect() {
        stubDataset(
                "ds-sql",
                "sql_query",
                "{\"sql\":\"SELECT LAST_UPDATE_TIME FROM orders\"}",
                "src-1");

        ConnectionConfig conn = mysqlConnection();
        when(configHelper.toConnectionConfig(eq("mysql"), any(), eq(10), eq(30_000))).thenReturn(conn);
        when(adHocQueryExecutor.execute(eq("src-1"), eq(conn), any(), eq(QueryOptions.preview())))
                .thenReturn(new QueryResult(List.of("LAST_UPDATE_TIME"), List.of(Map.of("LAST_UPDATE_TIME", "2024-01-01")), 5L));

        var result = service.preview("ds-sql");

        assertEquals(1, result.columns().size());
        assertEquals("LAST_UPDATE_TIME", result.columns().get(0));

        ArgumentCaptor<String> sqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(adHocQueryExecutor).execute(eq("src-1"), eq(conn), sqlCaptor.capture(), eq(QueryOptions.preview()));
        assertTrue(sqlCaptor.getValue().toUpperCase().contains("LAST_UPDATE_TIME"));
        verify(queryCacheInvalidator).evictDataset("ds-sql");
    }

    @Test
    void preview_union_executesCombinedSelect() {
        stubDataset(
                "ds-union",
                "union",
                """
                {"unionType":"UNION ALL","queries":[
                  {"sql":"SELECT region FROM east"},
                  {"sql":"SELECT region FROM west"}
                ]}
                """,
                "src-1");

        ConnectionConfig conn = mysqlConnection();
        when(configHelper.toConnectionConfig(eq("mysql"), any(), eq(10), eq(30_000))).thenReturn(conn);
        when(adHocQueryExecutor.execute(eq("src-1"), eq(conn), any(), eq(QueryOptions.preview())))
                .thenReturn(new QueryResult(List.of("region"), List.of(Map.of("region", "华东")), 3L));

        service.preview("ds-union");

        ArgumentCaptor<String> sqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(adHocQueryExecutor).execute(eq("src-1"), eq(conn), sqlCaptor.capture(), eq(QueryOptions.preview()));
        String sql = sqlCaptor.getValue().toUpperCase();
        assertTrue(sql.contains("UNION ALL"));
        assertTrue(sql.contains("EAST"));
        assertTrue(sql.contains("WEST"));
    }

    @Test
    void update_sqlQuery_clearsExistingPublishSafe() {
        stubActiveSource("src-1");

        BiDataset existing = new BiDataset();
        existing.setId("ds-sql");
        existing.setSourceId("src-1");
        existing.setDatasetType("table");
        existing.setPublishSafe(1);
        existing.setQueryConfig("{\"schema\":\"easybi\",\"table\":\"orders\"}");
        when(datasetMapper.selectById("ds-sql")).thenReturn(existing);

        ObjectNode queryConfig = objectMapper.createObjectNode();
        queryConfig.put("sql", "SELECT id FROM orders");
        DatasetRequest request = new DatasetRequest(
                "SQL DS",
                "src-1",
                "sql_query",
                queryConfig,
                null,
                null,
                null,
                null,
                null);

        service.update("ds-sql", request);

        ArgumentCaptor<BiDataset> saved = ArgumentCaptor.forClass(BiDataset.class);
        verify(datasetMapper).updateById(saved.capture());
        assertEquals(0, saved.getValue().getPublishSafe());
        verify(operationAuditService).logOperation(
                eq("dataset.customSql.update"),
                eq("dataset"),
                eq("ds-sql"),
                anyString(),
                eq(true),
                eq(null),
                any(),
                any(),
                any());
    }

    @Test
    void create_rejectsPublishSafeOnSqlQuery() {
        ObjectNode queryConfig = objectMapper.createObjectNode();
        queryConfig.put("sql", "SELECT id FROM orders");
        DatasetRequest request = new DatasetRequest(
                "SQL DS",
                "src-1",
                "sql_query",
                queryConfig,
                null,
                null,
                true,
                null,
                null);

        BizException ex = assertThrows(BizException.class, () -> service.create(request));
        assertEquals(400, ex.getCode());
        assertTrue(ex.getMessage().contains("publish_safe"));
    }

    @Test
    void create_rejectsInvalidSqlQueryAtSaveTime() {
        stubActiveSource("src-1");
        ObjectNode queryConfig = objectMapper.createObjectNode();
        queryConfig.put("sql", "SELECT * INTO stolen FROM orders");
        DatasetRequest request = new DatasetRequest(
                "Bad SQL",
                "src-1",
                "sql_query",
                queryConfig,
                null,
                null,
                null,
                null,
                null);

        BizException ex = assertThrows(BizException.class, () -> service.create(request));
        assertEquals(400, ex.getCode());
        verify(resourceAccessService).requireDataSourceEdit("src-1");
    }

    @Test
    void listFieldValues_checksDataSourceViewNotEdit() {
        stubDataset(
                "ds-1",
                "table",
                "{\"schema\":\"public\",\"table\":\"orders\"}",
                "src-1");
        when(chartConfigValidationService.loadAllowedFieldNames("ds-1")).thenReturn(Set.of("status"));

        ConnectionConfig conn = mysqlConnection();
        when(configHelper.toConnectionConfig(eq("mysql"), any(), eq(10), eq(30_000))).thenReturn(conn);
        when(adHocQueryExecutor.execute(eq("src-1"), eq(conn), any(), eq(QueryOptions.preview())))
                .thenReturn(new QueryResult(List.of("status"), List.of(Map.of("status", "open")), 2L));

        service.listFieldValues("ds-1", "status", null, null, null, null, null);

        verify(resourceAccessService).requireDatasetView("ds-1");
        verify(resourceAccessService).requireDataSourceView("src-1");
        verify(resourceAccessService, never()).requireDataSourceEdit("src-1");
    }

    private void stubActiveSource(String sourceId) {
        BiDataSource source = new BiDataSource();
        source.setId(sourceId);
        source.setSourceType("mysql");
        source.setConfig("{}");
        source.setPoolConfig("{\"maxPoolSize\":10,\"queryTimeoutMs\":30000}");
        when(dataSourceMapper.selectOne(any(LambdaQueryWrapper.class))).thenReturn(source);
    }

    private void stubDataset(String datasetId, String type, String queryConfig, String sourceId) {
        BiDataset dataset = new BiDataset();
        dataset.setId(datasetId);
        dataset.setSourceId(sourceId);
        dataset.setDatasetType(type);
        dataset.setQueryConfig(queryConfig);
        when(datasetMapper.selectById(datasetId)).thenReturn(dataset);

        BiDataSource source = new BiDataSource();
        source.setId(sourceId);
        source.setSourceType("mysql");
        source.setConfig("{}");
        source.setPoolConfig("{\"maxPoolSize\":10,\"queryTimeoutMs\":30000}");
        when(dataSourceMapper.selectOne(any(LambdaQueryWrapper.class))).thenReturn(source);

        when(relationMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of());
    }

    private static ConnectionConfig mysqlConnection() {
        return new ConnectionConfig(
                DataSourceType.MYSQL,
                "127.0.0.1",
                3306,
                "demo",
                "root",
                "secret",
                "demo",
                10,
                30_000,
                null,
                null,
                null);
    }
}
