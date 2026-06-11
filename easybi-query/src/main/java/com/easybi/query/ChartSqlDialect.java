package com.easybi.query;

import com.easybi.common.enums.DataSourceType;
import com.easybi.common.exception.BizException;

/**
 * 图表 SQL 中的日期/同环比表达式，按数据源方言生成。
 */
public final class ChartSqlDialect {

    private ChartSqlDialect() {
    }

    public static String dimensionGroupExpr(String quotedField, String gran, DataSourceType type) {
        if (gran == null || gran.isBlank()) {
            return quotedField;
        }
        return switch (gran.toLowerCase()) {
            case "year" -> yearExpr(quotedField, type);
            case "month" -> yearMonthExpr(quotedField, type);
            case "day" -> yearMonthDayExpr(quotedField, type);
            default -> quotedField;
        };
    }

    /**
     * KPI 当期值：按 day/month/year 粒度取服务器当前日期的对应周期。
     */
    public static String kpiCurrentValueExpr(String quotedDate, String valueField, String aggregation,
                                             String compareType, String period, DataSourceType type) {
        String resolvedPeriod = resolveKpiPeriod(period);
        String cond = periodKeyExpr(quotedDate, resolvedPeriod, type) + " = "
                + currentPeriodAnchor(resolvedPeriod, type);
        return kpiConditionalAgg(aggregation, valueField, cond);
    }

    /**
     * KPI 对比期值：环比=上一日/月/年；同比=去年同日/同月/同年。
     */
    public static String kpiCompareValueExpr(String quotedDate, String valueField, String aggregation,
                                             String compareType, String period, DataSourceType type) {
        String resolvedPeriod = resolveKpiPeriod(period);
        String cond = periodKeyExpr(quotedDate, resolvedPeriod, type) + " = "
                + comparePeriodAnchor(compareType, resolvedPeriod, type);
        return kpiConditionalAgg(aggregation, valueField, cond);
    }

    /** day / month / year；历史 quarter 配置归并为 month */
    static String resolveKpiPeriod(String period) {
        if (period == null || period.isBlank()) {
            return "month";
        }
        String p = period.trim().toLowerCase();
        if ("quarter".equals(p)) {
            return "month";
        }
        return switch (p) {
            case "day", "month", "year" -> p;
            default -> "month";
        };
    }

    static String kpiConditionalAgg(String aggregation, String valueField, String whenCondition) {
        String agg = aggregation == null ? "sum" : aggregation.toLowerCase();
        return switch (agg) {
            case "sum" -> "SUM(CASE WHEN " + whenCondition + " THEN " + valueField + " ELSE 0 END)";
            case "count" -> "SUM(CASE WHEN " + whenCondition + " THEN 1 ELSE 0 END)";
            case "avg" -> "AVG(CASE WHEN " + whenCondition + " THEN " + valueField + " END)";
            case "max" -> "MAX(CASE WHEN " + whenCondition + " THEN " + valueField + " END)";
            case "min" -> "MIN(CASE WHEN " + whenCondition + " THEN " + valueField + " END)";
            default -> throw new BizException(400, "Invalid aggregation for KPI compare: " + aggregation);
        };
    }

    private static String currentPeriodAnchor(String period, DataSourceType type) {
        return periodKeyExpr(currentDateExpr(type), period, type);
    }

    private static String comparePeriodAnchor(String compareType, String period, DataSourceType type) {
        if ("mom".equalsIgnoreCase(compareType)) {
            return switch (period) {
                case "day" -> periodKeyExpr(prevDayDateExpr(type), period, type);
                case "year" -> periodKeyExpr(prevYearDateExpr(type), period, type);
                default -> periodKeyExpr(prevMonthDateExpr(type), period, type);
            };
        }
        return switch (period) {
            case "day" -> periodKeyExpr(prevYearDateExpr(type), period, type);
            case "year" -> periodKeyExpr(prevYearDateExpr(type), period, type);
            default -> periodKeyExpr(prevYearDateExpr(type), period, type);
        };
    }

    private static String periodKeyExpr(String dateExpr, String period, DataSourceType type) {
        return switch (period) {
            case "day" -> yearMonthDayExpr(dateExpr, type);
            case "year" -> yearExpr(dateExpr, type);
            default -> yearMonthExpr(dateExpr, type);
        };
    }

    private static String prevDayDateExpr(DataSourceType type) {
        return switch (type) {
            case POSTGRESQL -> "(CURRENT_DATE - INTERVAL '1 day')";
            case ORACLE -> "(CURRENT_DATE - 1)";
            case SQLSERVER -> "DATEADD(DAY, -1, CAST(GETDATE() AS DATE))";
            default -> "DATE_SUB(CURDATE(), INTERVAL 1 DAY)";
        };
    }

    private static String prevYearDateExpr(DataSourceType type) {
        return sameMonthLastYearDateExpr(type);
    }

    private static String sameMonthLastYearDateExpr(DataSourceType type) {
        return switch (type) {
            case POSTGRESQL -> "(CURRENT_DATE - INTERVAL '1 year')";
            case ORACLE -> "ADD_MONTHS(CURRENT_DATE, -12)";
            case SQLSERVER -> "DATEADD(YEAR, -1, CAST(GETDATE() AS DATE))";
            default -> "DATE_SUB(CURDATE(), INTERVAL 1 YEAR)";
        };
    }

    private static String currentDateExpr(DataSourceType type) {
        return switch (type) {
            case POSTGRESQL, ORACLE -> "CURRENT_DATE";
            case SQLSERVER -> "CAST(GETDATE() AS DATE)";
            default -> "CURDATE()";
        };
    }

    private static String prevMonthDateExpr(DataSourceType type) {
        return switch (type) {
            case POSTGRESQL -> "(CURRENT_DATE - INTERVAL '1 month')";
            case ORACLE -> "ADD_MONTHS(CURRENT_DATE, -1)";
            case SQLSERVER -> "DATEADD(MONTH, -1, CAST(GETDATE() AS DATE))";
            default -> "DATE_SUB(CURDATE(), INTERVAL 1 MONTH)";
        };
    }

    private static String yearOfExpr(String field, DataSourceType type) {
        return switch (type) {
            case POSTGRESQL, ORACLE -> "EXTRACT(YEAR FROM " + field + ")";
            case SQLSERVER -> "YEAR(" + field + ")";
            default -> "YEAR(" + field + ")";
        };
    }

    private static String yearExpr(String field, DataSourceType type) {
        return switch (type) {
            case POSTGRESQL, ORACLE -> "TO_CHAR(" + field + ", 'YYYY')";
            case SQLSERVER -> "FORMAT(" + field + ", 'yyyy')";
            default -> "DATE_FORMAT(" + field + ", '%Y')";
        };
    }

    private static String yearMonthExpr(String field, DataSourceType type) {
        return switch (type) {
            case POSTGRESQL, ORACLE -> "TO_CHAR(" + field + ", 'YYYY-MM')";
            case SQLSERVER -> "FORMAT(" + field + ", 'yyyy-MM')";
            default -> "DATE_FORMAT(" + field + ", '%Y-%m')";
        };
    }

    private static String yearMonthDayExpr(String field, DataSourceType type) {
        return switch (type) {
            case POSTGRESQL, ORACLE -> "TO_CHAR(" + field + ", 'YYYY-MM-DD')";
            case SQLSERVER -> "FORMAT(" + field + ", 'yyyy-MM-dd')";
            default -> "DATE_FORMAT(" + field + ", '%Y-%m-%d')";
        };
    }
}
