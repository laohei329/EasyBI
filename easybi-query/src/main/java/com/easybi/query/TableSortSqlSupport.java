package com.easybi.query;

import com.fasterxml.jackson.databind.JsonNode;

/**
 * 表格 chartConfig.tableSort → SQL ORDER BY（与前端展示列名/alias 对齐）。
 */
public final class TableSortSqlSupport {

    private TableSortSqlSupport() {
    }

    public static String appendOrderBy(String sql, JsonNode chartConfig,
                                       JsonNode dimensions, JsonNode measures) {
        if (sql == null || sql.isBlank() || chartConfig == null) {
            return sql;
        }
        JsonNode sort = chartConfig.path("tableSort");
        String fieldKey = sort.path("field").asText("").trim();
        if (fieldKey.isEmpty()) {
            return sql;
        }
        String orderCol = resolveSortColumn(fieldKey, dimensions, measures);
        if (orderCol == null) {
            return sql;
        }
        String order = "desc".equalsIgnoreCase(sort.path("order").asText("asc")) ? "DESC" : "ASC";
        return sql + " ORDER BY " + orderCol + " " + order;
    }

    static String resolveSortColumn(String fieldKey, JsonNode dimensions, JsonNode measures) {
        if (dimensions != null && dimensions.isArray()) {
            for (JsonNode d : dimensions) {
                String field = d.path("field_name").asText("").trim();
                if (field.isEmpty()) {
                    continue;
                }
                String alias = ChartConfigSanitizer.quoteAlias(d, field);
                String display = d.path("display_name").asText("").trim();
                if (fieldKey.equals(field) || fieldKey.equals(alias)
                        || (!display.isEmpty() && fieldKey.equals(display))) {
                    return "`" + alias + "`";
                }
            }
        }
        if (measures != null && measures.isArray()) {
            for (JsonNode m : measures) {
                String field = m.path("field_name").asText("").trim();
                if (field.isEmpty()) {
                    continue;
                }
                String alias = ChartConfigSanitizer.quoteAlias(m, field);
                if (fieldKey.equals(field) || fieldKey.equals(alias)) {
                    return "`" + alias + "`";
                }
            }
        }
        return null;
    }
}
