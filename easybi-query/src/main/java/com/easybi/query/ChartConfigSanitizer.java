package com.easybi.query;

import com.easybi.common.constants.ChartTypes;
import com.easybi.common.constants.FilterOps;
import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * ChartConfig 字段/聚合白名单校验，防止标识符注入进入 SQL。
 */
public final class ChartConfigSanitizer {

    private static final Pattern IDENTIFIER = Pattern.compile("^[a-zA-Z_][a-zA-Z0-9_]{0,63}$");
    private static final Pattern SAFE_ALIAS = Pattern.compile("^[\\u4e00-\\u9fa5a-zA-Z0-9_\\s\\-]{0,64}$");
    private static final Set<String> ALLOWED_AGG = Set.of("sum", "avg", "count", "max", "min");
    private static final Set<String> ALLOWED_CHART_TYPES = ChartTypes.ALL;
    private static final Set<String> ALLOWED_FILTER_OPS = FilterOps.ALL;

    private ChartConfigSanitizer() {
    }

    public static void validateChartType(String chartType) {
        if (!ChartTypes.isKnownChartType(chartType)) {
            throw new BizException(400, "Invalid chart type: " + chartType);
        }
    }

    /** SQL 标识符格式校验（表/列/别名.field） */
    public static String validateSqlIdentifier(String name, String label) {
        if (name == null || name.isBlank()) {
            throw new BizException(400, label + " is required");
        }
        if (!IDENTIFIER.matcher(name).matches()) {
            throw new BizException(400, "Invalid " + label + ": " + name);
        }
        return name;
    }

    /** 行级权限等场景下的裸字段名校验 */
    public static String validatePlainFieldName(String field, Set<String> allowedFields) {
        if (field == null || field.isBlank()) {
            throw new BizException(403, "Row-level rule missing field");
        }
        if (!IDENTIFIER.matcher(field).matches()) {
            throw new BizException(403, "Invalid row-level field name: " + field);
        }
        if (allowedFields != null && !allowedFields.isEmpty() && !allowedFields.contains(field)) {
            throw new BizException(403, "Row-level field not allowed: " + field);
        }
        return field;
    }

    /**
     * @param allowedFields 数据集字段白名单；为空时仅做标识符格式校验（弱模式，不推荐）
     */
    public static void validate(JsonNode chartConfig, String chartType, Set<String> allowedFields) {
        validateChartType(chartType);
        chartType = ChartTypes.canonicalChartType(chartType);
        if (chartConfig == null || chartConfig.isNull()) {
            throw new BizException(400, "Chart config is required");
        }
        boolean strict = allowedFields != null && !allowedFields.isEmpty();

        validateFilters(chartConfig.path("filters"), strict, allowedFields);

        ChartTypeRequirements.validateStructure(chartConfig, chartType);

        if ("table".equals(chartType)) {
            validateTableColumns(chartConfig, strict, allowedFields);
            JsonNode measures = chartConfig.path("measures");
            if (measures.isArray()) {
                for (JsonNode m : measures) {
                    if (!m.path("field_name").asText("").isBlank()) {
                        validateMeasure(m, strict, allowedFields);
                    }
                }
            }
            return;
        }

        if ("pivot".equals(chartType)) {
            validatePivot(chartConfig, strict, allowedFields);
            return;
        }

        JsonNode dimensions = chartConfig.path("dimensions");
        JsonNode measures = chartConfig.path("measures");

        if ("kpi".equals(chartType) || "gauge".equals(chartType) || "progress".equals(chartType)) {
            if (!measures.isArray() || measures.isEmpty()) {
                throw new BizException(400, chartType + " requires at least one measure");
            }
            validateMeasure(measures.get(0), strict, allowedFields);
            return;
        }

        if (!dimensions.isArray() || dimensions.isEmpty() || !measures.isArray() || measures.isEmpty()) {
            throw new BizException(400, "Chart requires dimensions and measures");
        }
        for (JsonNode d : dimensions) {
            resolveFieldName(d, strict, allowedFields);
            resolveAlias(d.path("display_name"));
            resolveDateGranularity(d.path("dateGranularity"));
        }
        JsonNode series = chartConfig.path("series");
        if (series.isArray()) {
            for (JsonNode s : series) {
                resolveFieldName(s, strict, allowedFields);
                resolveAlias(s.path("display_name"));
                resolveDateGranularity(s.path("dateGranularity"));
            }
        }
        for (JsonNode m : measures) {
            validateMeasure(m, strict, allowedFields);
        }
    }

    public static String quoteField(JsonNode node, Set<String> allowedFields) {
        String name = resolveFieldName(node, allowedFields != null && !allowedFields.isEmpty(), allowedFields);
        return "`" + name.replace("`", "") + "`";
    }

    public static String quoteAggregation(JsonNode measureNode) {
        String agg = measureNode.path("aggregation").asText("sum").toLowerCase(Locale.ROOT);
        if (!ALLOWED_AGG.contains(agg)) {
            throw new BizException(400, "Invalid aggregation: " + agg);
        }
        return agg;
    }

    public static String quoteAlias(JsonNode node, String fallbackField) {
        String raw = node.has("alias") ? node.path("alias").asText(fallbackField)
                : node.has("display_name") ? node.path("display_name").asText(fallbackField)
                : fallbackField;
        return quoteAliasLiteral(raw);
    }

    private static void validateMeasure(JsonNode m, boolean strict, Set<String> allowedFields) {
        resolveFieldName(m, strict, allowedFields);
        quoteAggregation(m);
        if (m.has("alias")) {
            resolveAlias(m.path("alias"));
        }
    }

    private static String resolveFieldName(JsonNode node, boolean strict, Set<String> allowedFields) {
        String name = null;
        if (node.has("field_name")) {
            name = node.get("field_name").asText();
        } else if (node.has("field_id")) {
            name = node.get("field_id").asText();
        }
        if (name == null || name.isBlank()) {
            throw new BizException(400, "Field mapping missing field_name");
        }
        if (!IDENTIFIER.matcher(name).matches()) {
            throw new BizException(400, "Invalid field name: " + name);
        }
        if (strict && !allowedFields.contains(name)) {
            throw new BizException(400, "Field not allowed for dataset: " + name);
        }
        return name;
    }

    private static void resolveAlias(JsonNode aliasNode) {
        if (aliasNode == null || aliasNode.isMissingNode() || aliasNode.isNull()) {
            return;
        }
        quoteAliasLiteral(aliasNode.asText(""));
    }

    private static void resolveDateGranularity(JsonNode granNode) {
        if (granNode == null || granNode.isMissingNode() || granNode.isNull()) {
            return;
        }
        String gran = granNode.asText("").toLowerCase(Locale.ROOT);
        if (!gran.isBlank() && !Set.of("day", "month", "year").contains(gran)) {
            throw new BizException(400, "Invalid dateGranularity: " + gran);
        }
    }

    public static void validateFilters(JsonNode filters, boolean strict, Set<String> allowedFields) {
        if (filters == null || filters.isMissingNode() || !filters.isArray()) {
            return;
        }
        for (JsonNode f : filters) {
            resolveFieldName(f, strict, allowedFields);
            String op = f.path("op").asText("eq").toLowerCase(Locale.ROOT);
            if (!ALLOWED_FILTER_OPS.contains(op)) {
                throw new BizException(400, "Unsupported filter op: " + op);
            }
            if ("between".equals(op)) {
                quoteFilterValue(f.path("value").asText(null));
                quoteFilterValue(f.path("value_to").asText(null));
            } else if ("in".equals(op)) {
                JsonNode values = f.path("values");
                if (!values.isArray() || values.isEmpty()) {
                    throw new BizException(400, "Filter op=in requires non-empty values array");
                }
                for (JsonNode v : values) {
                    quoteFilterValue(v.asText(null));
                }
            } else {
                quoteFilterValue(f.path("value").asText(null));
            }
        }
    }

    private static void validateTableColumns(JsonNode chartConfig, boolean strict, Set<String> allowedFields) {
        JsonNode dimensions = chartConfig.path("dimensions");
        if (strict && (!dimensions.isArray() || dimensions.isEmpty())) {
            throw new BizException(400, "Table chart requires explicit columns");
        }
        if (dimensions.isArray()) {
            for (JsonNode d : dimensions) {
                resolveFieldName(d, strict, allowedFields);
            }
        }
    }

    private static void validatePivot(JsonNode chartConfig, boolean strict, Set<String> allowedFields) {
        JsonNode rows = chartConfig.path("rows");
        JsonNode columns = chartConfig.path("columns");
        JsonNode measures = chartConfig.path("measures");
        if (!rows.isArray() || rows.isEmpty() || !columns.isArray() || columns.isEmpty()
                || !measures.isArray() || measures.isEmpty()) {
            throw new BizException(400, "Pivot requires rows, columns and measures");
        }
        for (JsonNode d : rows) {
            resolveFieldName(d, strict, allowedFields);
        }
        for (JsonNode d : columns) {
            resolveFieldName(d, strict, allowedFields);
        }
        for (JsonNode m : measures) {
            validateMeasure(m, strict, allowedFields);
        }
    }

    public static String quoteFilterValue(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BizException(400, "Filter value is required");
        }
        if (raw.length() > 256 || raw.contains("'") || raw.contains(";") || raw.contains("--")) {
            throw new BizException(400, "Invalid filter value");
        }
        return "'" + raw.replace("'", "''") + "'";
    }

    private static String quoteAliasLiteral(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        if (!SAFE_ALIAS.matcher(raw).matches()) {
            throw new BizException(400, "Invalid alias or display name");
        }
        return raw.replace("`", "");
    }
}
