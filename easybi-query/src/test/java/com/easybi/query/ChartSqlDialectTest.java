package com.easybi.query;

import com.easybi.common.enums.DataSourceType;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ChartSqlDialectTest {

    @Test
    void kpiCompareMom_mysql() {
        String current = ChartSqlDialect.kpiCurrentValueExpr(
                "`order_date`", "`amount`", "sum", "mom", "month", DataSourceType.MYSQL);
        assertTrue(current.contains("DATE_FORMAT"));
        assertTrue(current.contains("CURDATE()"));
        assertTrue(current.contains("SUM(CASE WHEN"));
        String compare = ChartSqlDialect.kpiCompareValueExpr(
                "`order_date`", "`amount`", "sum", "mom", "month", DataSourceType.MYSQL);
        assertTrue(compare.contains("DATE_SUB(CURDATE(), INTERVAL 1 MONTH)"));
    }

    @Test
    void kpiCompareYoyMonth_mysql() {
        String compare = ChartSqlDialect.kpiCompareValueExpr(
                "`order_date`", "`amount`", "sum", "yoy", "month", DataSourceType.MYSQL);
        assertTrue(compare.contains("DATE_SUB(CURDATE(), INTERVAL 1 YEAR)"));
        assertFalseFullYearCompare(compare);
    }

    @Test
    void kpiCompareMom_postgresql() {
        String current = ChartSqlDialect.kpiCurrentValueExpr(
                "\"order_date\"", "\"amount\"", "sum", "mom", "month", DataSourceType.POSTGRESQL);
        assertTrue(current.contains("TO_CHAR"));
        assertTrue(current.contains("CURRENT_DATE"));
        String compare = ChartSqlDialect.kpiCompareValueExpr(
                "\"order_date\"", "\"amount\"", "sum", "mom", "month", DataSourceType.POSTGRESQL);
        assertTrue(compare.contains("INTERVAL '1 month'"));
    }

    @Test
    void kpiConditionalAgg_count() {
        String expr = ChartSqlDialect.kpiConditionalAgg("count", "`amount`", "1=1");
        assertTrue(expr.contains("SUM(CASE WHEN 1=1 THEN 1 ELSE 0 END)"));
    }

    @Test
    void resolveKpiPeriod_supportsDayMonthYear() {
        assertEquals("day", ChartSqlDialect.resolveKpiPeriod("day"));
        assertEquals("month", ChartSqlDialect.resolveKpiPeriod("month"));
        assertEquals("year", ChartSqlDialect.resolveKpiPeriod("year"));
        assertEquals("month", ChartSqlDialect.resolveKpiPeriod("quarter"));
    }

    @Test
    void kpiCompareMomDay_mysql() {
        String compare = ChartSqlDialect.kpiCompareValueExpr(
                "`order_date`", "`amount`", "sum", "mom", "day", DataSourceType.MYSQL);
        assertTrue(compare.contains("DATE_SUB(CURDATE(), INTERVAL 1 DAY)"));
        assertTrue(compare.contains("'%Y-%m-%d'"));
    }

    @Test
    void dimensionGranularity_postgresql() {
        String expr = ChartSqlDialect.dimensionGroupExpr("\"order_date\"", "month", DataSourceType.POSTGRESQL);
        assertTrue(expr.contains("TO_CHAR"));
        assertTrue(expr.contains("YYYY-MM"));
    }

    private static void assertFalseFullYearCompare(String sql) {
        assertTrue(!sql.contains("YEAR(") || sql.contains("DATE_SUB"));
    }
}
