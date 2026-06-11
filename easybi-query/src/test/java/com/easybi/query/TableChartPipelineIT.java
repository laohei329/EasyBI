package com.easybi.query;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.AdapterFactory;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import com.easybi.metadata.adapter.model.QueryOptions;
import com.easybi.metadata.adapter.model.QueryResult;
import com.easybi.metadata.adapter.pool.PooledConnection;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 真实 JDBC（H2 MySQL 模式）集成：配置 display_name/alias → SQL → 查询列名（API columns 契约）。
 * 与前端 {@code resolveTableColumnKey} / {@code tableChartAliasContract.test.ts} 对齐。
 */
class TableChartPipelineIT {

    private static final String JDBC =
            "jdbc:h2:mem:table_chart_pipeline;DB_CLOSE_DELAY=-1;MODE=MySQL";

    private final ChartSQLBuilder builder = new ChartSQLBuilder();
    private final ObjectMapper mapper = new ObjectMapper();
    private final AdapterFactory adapterFactory = new AdapterFactory();

    @BeforeAll
    static void seed() throws Exception {
        try (Connection conn = DriverManager.getConnection(JDBC, "sa", "");
             Statement st = conn.createStatement()) {
            st.execute("""
                    CREATE TABLE IF NOT EXISTS demo_orders (
                      region VARCHAR(32),
                      product VARCHAR(32),
                      amount DECIMAL(12,2)
                    )
                    """);
            st.execute("DELETE FROM demo_orders");
            st.execute("""
                    INSERT INTO demo_orders (region, product, amount) VALUES
                    ('华北', '产品A', 100),
                    ('华东', '产品B', 200)
                    """);
        }
    }

    @Test
    void detailTable_configSqlAndApiColumnsAlignWithDisplayNames() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[
                   {"field_name":"region","display_name":"地区"},
                   {"field_name":"amount","display_name":"销售额"}],
                 "measures":[],
                 "tableSort":{"field":"销售额","order":"asc"}}
                """);
        String sql = builder.build(
                "SELECT region, product, amount FROM demo_orders",
                config,
                "table",
                Set.of("region", "product", "amount"),
                List.of(),
                DataSourceType.MYSQL);

        QueryResult raw = execute(sql);
        assertEquals(List.of("地区", "销售额"), raw.columns());
        assertTrue(raw.rows().size() >= 1);
        assertTrue(raw.rows().get(0).containsKey("地区"));
        assertTrue(raw.rows().get(0).containsKey("销售额"));
        assertTrue(sql.contains("AS `地区`"));
        assertTrue(sql.contains("AS `销售额`"));
        assertTrue(sql.contains("ORDER BY `销售额` ASC"));
    }

    @Test
    void groupedTable_configSqlAndApiColumnsAlignWithMeasureAlias() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region","display_name":"地区"}],
                 "measures":[{"field_name":"amount","aggregation":"sum","alias":"销售额"}],
                 "tableSort":{"field":"销售额","order":"desc"}}
                """);
        String sql = builder.build(
                "SELECT region, product, amount FROM demo_orders",
                config,
                "table",
                Set.of("region", "product", "amount"),
                List.of(),
                DataSourceType.MYSQL);

        QueryResult raw = execute(sql);
        assertEquals(List.of("地区", "销售额"), raw.columns());
        assertTrue(sql.contains("GROUP BY"));
        assertTrue(sql.contains("AS `销售额`"));
        assertTrue(sql.contains("ORDER BY `销售额` DESC"));

        String orderCol = TableSortSqlSupport.resolveSortColumn(
                "销售额",
                config.path("dimensions"),
                config.path("measures"));
        assertEquals("`销售额`", orderCol);
    }

    private QueryResult execute(String sql) throws Exception {
        ConnectionConfig config = new ConnectionConfig(
                DataSourceType.MYSQL,
                "localhost",
                3306,
                "table_chart_pipeline",
                "sa",
                "p",
                JDBC,
                1,
                30_000,
                null,
                null,
                null);
        try (Connection jdbc = DriverManager.getConnection(JDBC, "sa", "");
             PooledConnection pooled = new PooledConnection(jdbc, "table-chart-pipeline-it")) {
            return adapterFactory.getAdapter(DataSourceType.MYSQL)
                    .executeQuery(pooled, sql, QueryOptions.forQuery(config));
        }
    }
}
