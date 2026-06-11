package com.easybi.query;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 表格 display_name / alias → SQL 列名 → tableSort ORDER BY 全链路契约。
 */
class TableChartAliasContractTest {

    private final ChartSQLBuilder builder = new ChartSQLBuilder();
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void detailTable_displayNameFlowsThroughSqlAndSort() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[
                   {"field_name":"region","display_name":"地区"},
                   {"field_name":"amount","display_name":"销售额"}],
                 "measures":[],
                 "tableSort":{"field":"销售额","order":"asc"}}
                """);
        String sql = builder.build(
                "SELECT * FROM demo_orders",
                config,
                "table",
                Set.of("region", "amount"));

        assertTrue(sql.contains("AS `地区`"), sql);
        assertTrue(sql.contains("AS `销售额`"), sql);
        assertTrue(sql.contains("ORDER BY `销售额` ASC"), sql);

        String orderCol = TableSortSqlSupport.resolveSortColumn(
                "销售额",
                config.path("dimensions"),
                config.path("measures"));
        assertEquals("`销售额`", orderCol);
    }

    @Test
    void groupedTable_measureAliasFlowsThroughSqlAndSort() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region","display_name":"地区"}],
                 "measures":[{"field_name":"amount","aggregation":"sum","alias":"销售额"}],
                 "tableSort":{"field":"销售额","order":"desc"}}
                """);
        String sql = builder.build(
                "SELECT * FROM demo_orders",
                config,
                "table",
                Set.of("region", "amount"));

        assertTrue(sql.contains("GROUP BY"), sql);
        assertTrue(sql.contains("AS `销售额`"), sql);
        assertTrue(sql.contains("ORDER BY `销售额` DESC"), sql);

        String orderCol = TableSortSqlSupport.resolveSortColumn(
                "销售额",
                config.path("dimensions"),
                config.path("measures"));
        assertEquals("`销售额`", orderCol);
    }

    @Test
    void legacyGroupTableType_stillCanonicalizesToTableSql() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region","display_name":"地区"}],
                 "measures":[{"field_name":"amount","aggregation":"sum","alias":"销售额"}]}
                """);
        String sql = builder.build(
                "SELECT * FROM demo_orders",
                config,
                "group_table",
                Set.of("region", "amount"));
        assertTrue(sql.contains("GROUP BY"), sql);
        assertTrue(sql.contains("AS `销售额`"), sql);
    }
}
