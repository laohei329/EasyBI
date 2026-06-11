package com.easybi.query;

import com.easybi.common.enums.DataSourceType;
import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.JsonNode;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * 根据 ChartConfig 生成聚合查询 SQL（字段经 {@link ChartConfigSanitizer} 校验后引用）。
 */
public class ChartSQLBuilder {

    /** 与 easybi.query.chart-row-limit 默认值对齐 */
    public static final int DEFAULT_CHART_ROW_LIMIT = 1000;

    public String build(String baseFromSql, JsonNode chartConfig, String chartType, Set<String> allowedFields) {
        return build(baseFromSql, chartConfig, chartType, allowedFields, List.of(), DataSourceType.MYSQL);
    }

    public String build(String baseFromSql, JsonNode chartConfig, String chartType,
                        Set<String> allowedFields, List<String> rowLevelConditions) {
        return build(baseFromSql, chartConfig, chartType, allowedFields, rowLevelConditions, DataSourceType.MYSQL);
    }

    public String build(String baseFromSql, JsonNode chartConfig, String chartType,
                        Set<String> allowedFields, List<String> rowLevelConditions, DataSourceType sourceType) {
        return build(baseFromSql, chartConfig, chartType, allowedFields, rowLevelConditions, sourceType,
                DEFAULT_CHART_ROW_LIMIT);
    }

    public String build(String baseFromSql, JsonNode chartConfig, String chartType,
                        Set<String> allowedFields, List<String> rowLevelConditions,
                        DataSourceType sourceType, int chartRowLimit) {
        chartType = com.easybi.common.constants.ChartTypes.canonicalChartType(chartType);
        ChartConfigSanitizer.validate(chartConfig, chartType, allowedFields);
        int rowLimit = chartRowLimit > 0 ? chartRowLimit : DEFAULT_CHART_ROW_LIMIT;

        JsonNode dimensions = chartConfig.path("dimensions");
        JsonNode measures = chartConfig.path("measures");

        String where = buildWhereClause(chartConfig.path("filters"), allowedFields, rowLevelConditions);

        if ("table".equals(chartType)) {
            if (countFilledMeasures(measures) == 0) {
                return buildTableSql(baseFromSql, chartConfig, allowedFields, where, sourceType, rowLimit);
            }
            // 有度量：分组汇总，走下方聚合 SQL
        } else if ("pivot".equals(chartType)) {
            return buildPivotSql(baseFromSql, chartConfig, allowedFields, where, sourceType);
        }
        if ("kpi".equals(chartType) || "gauge".equals(chartType) || "progress".equals(chartType)) {
            if (!measures.isArray() || measures.isEmpty()) {
                throw new BizException(400, chartType + " requires at least one measure");
            }
            JsonNode m = measures.get(0);
            if ("kpi".equals(chartType)) {
                JsonNode kpiCompare = chartConfig.path("kpiCompare");
                if (kpiCompare.path("enabled").asBoolean(false)) {
                    return buildKpiCompareSql(baseFromSql, kpiCompare, m, allowedFields,
                            chartConfig.path("filters"), rowLevelConditions, sourceType);
                }
            }
            String agg = ChartConfigSanitizer.quoteAggregation(m);
            String field = ChartConfigSanitizer.quoteField(m, allowedFields);
            return "SELECT " + agg + "(" + field + ") AS value FROM " + wrapSubquery(baseFromSql) + " t" + where;
        }

        if (!dimensions.isArray() || dimensions.isEmpty() || !measures.isArray() || measures.isEmpty()) {
            throw new BizException(400, "Chart requires dimensions and measures");
        }

        List<JsonNode> groupingDims = collectGroupingDimensions(chartConfig);
        if (groupingDims.isEmpty()) {
            throw new BizException(400, "Chart requires at least one dimension");
        }

        StringBuilder select = new StringBuilder("SELECT ");
        StringBuilder groupBy = new StringBuilder(" GROUP BY ");

        for (int i = 0; i < groupingDims.size(); i++) {
            if (i > 0) {
                select.append(", ");
                groupBy.append(", ");
            }
            JsonNode d = groupingDims.get(i);
            String field = ChartConfigSanitizer.quoteField(d, allowedFields);
            String alias = ChartConfigSanitizer.quoteAlias(d, field);
            String expr = dimensionGroupExpr(d, allowedFields, sourceType);
            select.append(expr).append(" AS `").append(alias).append("`");
            groupBy.append(i + 1);
        }
        for (int i = 0; i < measures.size(); i++) {
            JsonNode m = measures.get(i);
            String agg = ChartConfigSanitizer.quoteAggregation(m);
            String field = ChartConfigSanitizer.quoteField(m, allowedFields);
            String alias = ChartConfigSanitizer.quoteAlias(m, field);
            select.append(", ").append(agg).append("(").append(field).append(") AS `")
                    .append(alias).append("`");
        }

        select.append(" FROM ").append(wrapSubquery(baseFromSql)).append(" t").append(where);
        if ("pie".equals(chartType) || "bar".equals(chartType)
                || "line".equals(chartType)
                || "area".equals(chartType)
                || "scatter".equals(chartType) || "radar".equals(chartType) || "funnel".equals(chartType)
                || "combo".equals(chartType) || "table".equals(chartType) || "map".equals(chartType)
                || "heatmap".equals(chartType) || "wordcloud".equals(chartType)) {
            select.append(groupBy);
        }
        String groupedSql = TableSortSqlSupport.appendOrderBy(
                select.toString(), chartConfig, dimensions, measures);
        return SqlDialectSupport.appendRowLimit(groupedSql, sourceType, rowLimit);
    }

    private String buildTableSql(String baseFromSql, JsonNode chartConfig,
                                  Set<String> allowedFields, String where, DataSourceType sourceType,
                                  int chartRowLimit) {
        JsonNode dimensions = chartConfig.path("dimensions");
        java.util.List<String> selected = new java.util.ArrayList<>();
        if (!dimensions.isArray() || dimensions.isEmpty()) {
            throw new BizException(400, "Table chart requires explicit columns");
        }
        for (JsonNode d : dimensions) {
            String field = ChartConfigSanitizer.quoteField(d, allowedFields);
            String alias = ChartConfigSanitizer.quoteAlias(d, d.path("field_name").asText());
            selected.add(field + " AS `" + alias + "`");
        }
        String detailSql = "SELECT " + String.join(", ", selected)
                + " FROM " + wrapSubquery(baseFromSql) + " t" + where;
        detailSql = TableSortSqlSupport.appendOrderBy(
                detailSql, chartConfig, dimensions, chartConfig.path("measures"));
        return SqlDialectSupport.appendRowLimit(detailSql, sourceType, chartRowLimit);
    }

    private String buildWhereClause(JsonNode filters, Set<String> allowedFields, List<String> rowLevelConditions) {
        return buildWhereClause(filters, allowedFields, rowLevelConditions, null);
    }

    private String buildWhereClause(JsonNode filters, Set<String> allowedFields,
                                    List<String> rowLevelConditions, String excludeFieldName) {
        StringBuilder where = new StringBuilder();
        boolean hasFilter = filters != null && filters.isArray() && !filters.isEmpty();
        boolean hasRowLevel = rowLevelConditions != null && !rowLevelConditions.isEmpty();
        if (!hasFilter && !hasRowLevel) {
            return "";
        }
        where.append(" WHERE ");
        int clauseIdx = 0;
        if (hasFilter) {
            for (int i = 0; i < filters.size(); i++) {
                JsonNode f = filters.get(i);
                String fieldName = f.path("field_name").asText("");
                if (excludeFieldName != null && !excludeFieldName.isBlank()
                        && excludeFieldName.equals(fieldName)) {
                    continue;
                }
                if (clauseIdx++ > 0) {
                    where.append(" AND ");
                }
                String field = ChartConfigSanitizer.quoteField(f, allowedFields);
                String op = f.path("op").asText("eq");
                if ("between".equalsIgnoreCase(op)) {
                    String v1 = ChartConfigSanitizer.quoteFilterValue(f.path("value").asText());
                    String v2 = ChartConfigSanitizer.quoteFilterValue(f.path("value_to").asText());
                    where.append(field).append(" >= ").append(v1).append(" AND ")
                            .append(field).append(" <= ").append(v2);
                } else if ("in".equalsIgnoreCase(op)) {
                    JsonNode values = f.path("values");
                    where.append(field).append(" IN (");
                    for (int j = 0; j < values.size(); j++) {
                        if (j > 0) {
                            where.append(", ");
                        }
                        where.append(ChartConfigSanitizer.quoteFilterValue(values.get(j).asText()));
                    }
                    where.append(")");
                } else {
                    String value = ChartConfigSanitizer.quoteFilterValue(f.path("value").asText());
                    where.append(field).append(" = ").append(value);
                }
            }
        }
        if (hasRowLevel) {
            for (String cond : rowLevelConditions) {
                if (clauseIdx++ > 0) {
                    where.append(" AND ");
                }
                where.append(cond);
            }
        }
        if (clauseIdx == 0) {
            return "";
        }
        return where.toString();
    }

    private String buildPivotSql(String baseFromSql, JsonNode chartConfig, Set<String> allowedFields,
                                 String where, DataSourceType sourceType) {
        JsonNode rows = chartConfig.path("rows");
        JsonNode columns = chartConfig.path("columns");
        JsonNode measures = chartConfig.path("measures");

        StringBuilder select = new StringBuilder("SELECT ");
        StringBuilder groupBy = new StringBuilder(" GROUP BY ");
        int idx = 0;

        for (JsonNode d : rows) {
            if (idx > 0) {
                select.append(", ");
                groupBy.append(", ");
            }
            String field = ChartConfigSanitizer.quoteField(d, allowedFields);
            String alias = ChartConfigSanitizer.quoteAlias(d, field.replace("`", ""));
            select.append(field).append(" AS `").append(alias).append("`");
            groupBy.append(idx + 1);
            idx++;
        }
        for (JsonNode d : columns) {
            select.append(", ");
            groupBy.append(", ");
            String field = ChartConfigSanitizer.quoteField(d, allowedFields);
            String alias = ChartConfigSanitizer.quoteAlias(d, field.replace("`", ""));
            select.append(field).append(" AS `").append(alias).append("`");
            groupBy.append(idx + 1);
            idx++;
        }
        for (int i = 0; i < measures.size(); i++) {
            JsonNode m = measures.get(i);
            String agg = ChartConfigSanitizer.quoteAggregation(m);
            String field = ChartConfigSanitizer.quoteField(m, allowedFields);
            String alias = ChartConfigSanitizer.quoteAlias(m, field.replace("`", ""));
            select.append(", ").append(agg).append("(").append(field).append(") AS `")
                    .append(alias).append("`");
        }

        select.append(" FROM ").append(wrapSubquery(baseFromSql)).append(" t").append(where);
        select.append(groupBy);
        return SqlDialectSupport.appendRowLimit(select.toString(), sourceType, 2000);
    }

    private String buildKpiCompareSql(String baseFromSql, JsonNode kpiCompare, JsonNode measure,
                                      Set<String> allowedFields, JsonNode filters,
                                      List<String> rowLevelConditions, DataSourceType sourceType) {
        String dateFieldName = kpiCompare.path("dateField").asText("");
        if (dateFieldName.isBlank()) {
            throw new BizException(400, "KPI compare requires dateField");
        }
        ChartConfigSanitizer.validatePlainFieldName(dateFieldName, allowedFields);
        String compareType = kpiCompare.path("type").asText("yoy").toLowerCase();
        if (!Set.of("yoy", "mom").contains(compareType)) {
            throw new BizException(400, "Invalid KPI compare type: " + compareType);
        }
        String period = kpiCompare.path("period").asText("month").toLowerCase();
        period = ChartSqlDialect.resolveKpiPeriod(period);
        if (!Set.of("day", "month", "year").contains(period)) {
            throw new BizException(400, "Invalid KPI compare period: " + period);
        }
        String aggregation = ChartConfigSanitizer.quoteAggregation(measure);
        String valueField = ChartConfigSanitizer.quoteField(measure, allowedFields);
        String quotedDate = "`" + dateFieldName.replace("`", "") + "`";
        String where = buildWhereClause(filters, allowedFields, rowLevelConditions, dateFieldName);
        String from = wrapSubquery(baseFromSql) + " t" + where;
        String valueExpr = ChartSqlDialect.kpiCurrentValueExpr(
                quotedDate, valueField, aggregation, compareType, period, sourceType);
        String compareExpr = ChartSqlDialect.kpiCompareValueExpr(
                quotedDate, valueField, aggregation, compareType, period, sourceType);
        return "SELECT " + valueExpr + " AS value, " + compareExpr + " AS compare_value FROM " + from;
    }

    private String wrapSubquery(String baseSql) {
        String trimmed = baseSql.strip();
        return "(" + trimmed + ")";
    }

    /** X 轴维度 + 可选系列维度，供 GROUP BY 使用 */
    static List<JsonNode> collectGroupingDimensions(JsonNode chartConfig) {
        List<JsonNode> nodes = new ArrayList<>();
        JsonNode dimensions = chartConfig.path("dimensions");
        if (dimensions.isArray()) {
            for (JsonNode d : dimensions) {
                if (!d.path("field_name").asText("").isBlank()) {
                    nodes.add(d);
                }
            }
        }
        JsonNode series = chartConfig.path("series");
        if (series.isArray()) {
            for (JsonNode s : series) {
                if (!s.path("field_name").asText("").isBlank()) {
                    nodes.add(s);
                }
            }
        }
        return nodes;
    }

    static String dimensionGroupExpr(JsonNode d, Set<String> allowedFields, DataSourceType sourceType) {
        String field = ChartConfigSanitizer.quoteField(d, allowedFields);
        String gran = d.path("dateGranularity").asText("").toLowerCase();
        return ChartSqlDialect.dimensionGroupExpr(field, gran, sourceType);
    }

    private static int countFilledMeasures(JsonNode measures) {
        if (!measures.isArray()) {
            return 0;
        }
        int n = 0;
        for (JsonNode m : measures) {
            if (!m.path("field_name").asText("").isBlank()) {
                n++;
            }
        }
        return n;
    }
}
