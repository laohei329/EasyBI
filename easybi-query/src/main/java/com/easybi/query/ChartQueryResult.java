package com.easybi.query;

import java.util.List;
import java.util.Map;

public record ChartQueryResult(
        String chartId,
        List<String> columns,
        List<Map<String, Object>> rows,
        long queryTimeMs,
        boolean cacheHit,
        /** 非空表示该图表查询失败，columns/rows 为空 */
        String error,
        /** 实际执行的 SQL；缓存命中时为 null */
        String executedSql,
        /** 返回行数 */
        int rowCount,
        /** 本次查询应用的行数上限；0 表示未知（兼容旧缓存） */
        int rowLimit,
        /** 是否已达行数上限（rowLimit &gt; 0 且 rowCount &gt;= rowLimit） */
        boolean truncated
) {
    public ChartQueryResult {
        if (columns == null) {
            columns = List.of();
        }
        if (rows == null) {
            rows = List.of();
        }
        if (rowCount <= 0 && rows != null && !rows.isEmpty()) {
            rowCount = rows.size();
        }
    }

    public static ChartQueryResult success(
            String chartId,
            List<String> columns,
            List<Map<String, Object>> rows,
            long queryTimeMs,
            boolean cacheHit) {
        return success(chartId, columns, rows, queryTimeMs, cacheHit, null, 0, false);
    }

    public static ChartQueryResult success(
            String chartId,
            List<String> columns,
            List<Map<String, Object>> rows,
            long queryTimeMs,
            boolean cacheHit,
            String executedSql) {
        return success(chartId, columns, rows, queryTimeMs, cacheHit, executedSql, 0, false);
    }

    public static ChartQueryResult success(
            String chartId,
            List<String> columns,
            List<Map<String, Object>> rows,
            long queryTimeMs,
            boolean cacheHit,
            String executedSql,
            int rowLimit,
            boolean truncated) {
        int rowCount = rows != null ? rows.size() : 0;
        return new ChartQueryResult(
                chartId, columns, rows, queryTimeMs, cacheHit, null, executedSql,
                rowCount, rowLimit, truncated);
    }

    public static ChartQueryResult withError(String chartId, String error) {
        return new ChartQueryResult(chartId, List.of(), List.of(), 0, false, error, null, 0, 0, false);
    }

    /** 公开 API 响应：不返回实际执行的 SQL。 */
    public ChartQueryResult withoutExecutedSql() {
        if (executedSql == null) {
            return this;
        }
        return new ChartQueryResult(
                chartId, columns, rows, queryTimeMs, cacheHit, error, null, rowCount, rowLimit, truncated);
    }
}
