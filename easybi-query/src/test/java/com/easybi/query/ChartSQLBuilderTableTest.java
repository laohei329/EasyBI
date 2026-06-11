package com.easybi.query;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertTrue;

class ChartSQLBuilderTableTest {

    private final ChartSQLBuilder builder = new ChartSQLBuilder();
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void groupedTable_includesDimensionAndMeasureColumns() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[
                   {"field_name":"region","display_name":"region"},
                   {"field_name":"product","display_name":"product"}],
                 "measures":[
                   {"field_name":"amount","aggregation":"sum","alias":"销售额"},
                   {"field_name":"quantity","aggregation":"sum","alias":"数量"}]}
                """);
        String sql = builder.build(
                "SELECT * FROM demo_orders",
                config,
                "table",
                Set.of("region", "product", "amount", "quantity"));
        assertTrue(sql.contains("GROUP BY"), sql);
        assertTrue(sql.contains("sum(`amount`)"), sql);
        assertTrue(sql.contains("sum(`quantity`)"), sql);
        assertTrue(sql.contains("AS `销售额`"), sql);
        assertTrue(sql.contains("AS `数量`"), sql);
    }

    @Test
    void detailTable_appendsTableSortOrderBy() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"amount","display_name":"销售额"}],
                 "measures":[],
                 "tableSort":{"field":"销售额","order":"asc"}}
                """);
        String sql = builder.build(
                "SELECT * FROM demo_orders",
                config,
                "table",
                Set.of("amount"));
        assertTrue(sql.contains("ORDER BY `销售额` ASC"), sql);
    }

    @Test
    void detailTable_usesChartRowLimit() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region"}],"measures":[]}
                """);
        String sql = builder.build(
                "SELECT * FROM demo_orders",
                config,
                "table",
                Set.of("region"),
                java.util.List.of(),
                com.easybi.common.enums.DataSourceType.MYSQL,
                500);
        assertTrue(sql.contains("LIMIT 500"), sql);
    }

    @Test
    void groupTable_canonicalFromLegacyType() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"region","display_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum","alias":"amount"}]}
                """);
        String sql = builder.build(
                "SELECT * FROM demo_orders",
                config,
                "group_table",
                Set.of("region", "amount"));
        assertTrue(sql.contains("GROUP BY"), sql);
    }

    @Test
    void detailTable_selectsExplicitColumnsOnly() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[
                   {"field_name":"region"},
                   {"field_name":"product"},
                   {"field_name":"amount","display_name":"销售额"}],
                 "measures":[]}
                """);
        String sql = builder.build(
                "SELECT * FROM demo_orders",
                config,
                "table",
                Set.of("region", "product", "amount"));
        assertTrue(!sql.contains("GROUP BY"), sql);
        assertTrue(sql.contains("AS `region`"), sql);
        assertTrue(sql.contains("AS `销售额`"), sql);
    }

    @Test
    void detailTable_selectsCalculatedFieldFromEnrichedBase() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[
                   {"field_name":"order_date"},
                   {"field_name":"region"},
                   {"field_name":"product"},
                   {"field_name":"amount","display_name":"销售额"},
                   {"field_name":"quantity","display_name":"数量"},
                   {"field_name":"line_amount","display_name":"行金额"}],
                 "measures":[]}
                """);
        String enrichedBase = CalculatedFieldSqlBuilder.enrich(
                "SELECT * FROM demo_orders",
                java.util.List.of(new CalculatedField("line_amount", "[amount] * [quantity]")),
                Set.of("order_date", "region", "product", "amount", "quantity"));
        String sql = builder.build(
                enrichedBase,
                config,
                "table",
                Set.of("order_date", "region", "product", "amount", "quantity", "line_amount"));
        assertTrue(sql.contains("AS `行金额`"), sql);
        assertTrue(sql.contains("`line_amount`"), sql);
    }
}
