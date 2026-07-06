package com.easybi.query;

import com.easybi.common.enums.DataSourceType;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ChartSQLBuilderKpiTest {

    private final ChartSQLBuilder builder = new ChartSQLBuilder();
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void yoyMonth_usesSameMonthLastYear_notFullYear() throws Exception {
        var config = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"sum"}],
                 "kpiCompare":{"enabled":true,"type":"yoy","period":"month","dateField":"order_date"}}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "kpi",
                Set.of("amount", "order_date"), java.util.List.of(), DataSourceType.MYSQL);
        assertTrue(sql.contains("DATE_FORMAT(`order_date`, '%Y-%m')"));
        assertTrue(sql.contains("DATE_SUB(CURDATE(), INTERVAL 1 YEAR)"));
        assertFalse(sql.contains("YEAR(`order_date`) = YEAR(CURDATE()) - 1"));
    }

    @Test
    void yoyDay_usesSameDayLastYear() throws Exception {
        var config = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"sum"}],
                 "kpiCompare":{"enabled":true,"type":"yoy","period":"day","dateField":"order_date"}}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "kpi",
                Set.of("amount", "order_date"), java.util.List.of(), DataSourceType.MYSQL);
        assertTrue(sql.contains("DATE_FORMAT(`order_date`, '%Y-%m-%d')"));
        assertTrue(sql.contains("DATE_SUB(CURDATE(), INTERVAL 1 YEAR)"));
    }

    @Test
    void yoyYear_usesPreviousYear() throws Exception {
        var config = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"sum"}],
                 "kpiCompare":{"enabled":true,"type":"yoy","period":"year","dateField":"order_date"}}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "kpi",
                Set.of("amount", "order_date"), java.util.List.of(), DataSourceType.MYSQL);
        assertTrue(sql.contains("DATE_FORMAT(`order_date`, '%Y')"));
        assertTrue(sql.contains("DATE_SUB(CURDATE(), INTERVAL 1 YEAR)"));
    }

    @Test
    void momDay_usesPreviousDay() throws Exception {
        var config = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"sum"}],
                 "kpiCompare":{"enabled":true,"type":"mom","period":"day","dateField":"order_date"}}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "kpi",
                Set.of("amount", "order_date"), java.util.List.of(), DataSourceType.MYSQL);
        assertTrue(sql.contains("DATE_FORMAT(`order_date`, '%Y-%m-%d')"));
        assertTrue(sql.contains("DATE_SUB(CURDATE(), INTERVAL 1 DAY)"));
    }

    @Test
    void momMonth_usesPreviousMonth() throws Exception {
        var config = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"sum"}],
                 "kpiCompare":{"enabled":true,"type":"mom","period":"month","dateField":"order_date"}}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "kpi",
                Set.of("amount", "order_date"), java.util.List.of(), DataSourceType.MYSQL);
        assertTrue(sql.contains("DATE_SUB(CURDATE(), INTERVAL 1 MONTH)"));
    }

    @Test
    void momYear_usesPreviousYear() throws Exception {
        var config = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"sum"}],
                 "kpiCompare":{"enabled":true,"type":"mom","period":"year","dateField":"order_date"}}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "kpi",
                Set.of("amount", "order_date"), java.util.List.of(), DataSourceType.MYSQL);
        assertTrue(sql.contains("DATE_FORMAT(`order_date`, '%Y')"));
        assertTrue(sql.contains("DATE_SUB(CURDATE(), INTERVAL 1 YEAR)"));
    }

    @Test
    void respectsMeasureAggregation_avg() throws Exception {
        var config = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"avg"}],
                 "kpiCompare":{"enabled":true,"type":"mom","dateField":"order_date"}}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "kpi",
                Set.of("amount", "order_date"), java.util.List.of(), DataSourceType.MYSQL);
        assertTrue(sql.contains("AVG(CASE WHEN"));
    }

    @Test
    void excludesDateFieldFiltersForComparePeriod() throws Exception {
        var config = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"sum"}],
                 "kpiCompare":{"enabled":true,"type":"mom","dateField":"order_date"},
                 "filters":[
                   {"field_name":"order_date","op":"between","value":"2026-06-01","value_to":"2026-06-11"},
                   {"field_name":"region","op":"eq","value":"华东"}
                 ]}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "kpi",
                Set.of("amount", "order_date", "region"), java.util.List.of(), DataSourceType.MYSQL);
        assertTrue(sql.contains("`region` = '华东'"));
        assertFalse(sql.contains("`order_date` >= '2026-06-01'"));
        assertFalse(sql.contains("`order_date` <= '2026-06-11'"));
    }

    @Test
    void legacyQuarterPeriod_fallsBackToMonth() throws Exception {
        var config = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"sum"}],
                 "kpiCompare":{"enabled":true,"type":"yoy","period":"quarter","dateField":"order_date"}}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "kpi",
                Set.of("amount", "order_date"), java.util.List.of(), DataSourceType.MYSQL);
        assertTrue(sql.contains("DATE_FORMAT(`order_date`, '%Y-%m')"));
        assertFalse(sql.contains("-Q"));
    }

    @Test
    void kpiCompareSql_passesSqlExecutionGuard() throws Exception {
        var config = mapper.readTree("""
                {"measures":[{"field_name":"amount","aggregation":"sum"}],
                 "kpiCompare":{"enabled":true,"type":"yoy","period":"month","dateField":"order_date"},
                 "filters":[{"field_name":"region","op":"eq","value":"华东"}]}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "kpi",
                Set.of("amount", "order_date", "region"), java.util.List.of(), DataSourceType.MYSQL);
        assertDoesNotThrow(() -> SqlExecutionGuard.validateForExecution(sql));
        assertTrue(sql.contains("compare_value"));
        assertTrue(sql.contains("`region` = '华东'"));
    }
}
