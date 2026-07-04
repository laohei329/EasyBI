package com.easybi.query;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;

/**
 * 校验 chartConfig 中与 chartType 族/特性无关的字段（normalize 前调用，与前端 validateForeignChartFields 对齐）。
 */
public final class ChartConfigForeignFieldsValidator {

    private ChartConfigForeignFieldsValidator() {
    }

    public static List<String> collectIssues(JsonNode config, String chartType) {
        List<String> issues = new ArrayList<>();
        if (config == null || !config.isObject()) {
            return issues;
        }
        String type = chartType != null && !chartType.isBlank()
                ? chartType
                : config.path("chartType").asText("bar");
        String family = ChartFamilies.of(type);

        if (!"bar".equals(type) && isPresent(config, "barStyle")) {
            issues.add("barStyle 仅适用于柱状图");
        }
        if (!"pie".equals(type) && isPresent(config, "pieStyle")) {
            issues.add("pieStyle 仅适用于饼图");
        }
        if (!"gauge".equals(type) && isPresent(config, "gauge")) {
            issues.add("gauge 仅适用于仪表盘");
        }
        if (!"progress".equals(type) && isPresent(config, "progress")) {
            issues.add("progress 仅适用于进度图");
        }
        if (!"kpi".equals(type) && isPresent(config, "kpiCompare")) {
            issues.add("kpiCompare 仅适用于 KPI 图");
        }
        if (!"kpi".equals(type) && isPresent(config, "kpiStyle")) {
            issues.add("kpiStyle 仅适用于 KPI 图");
        }
        if (!"combo".equals(type) && hasNonEmptyArray(config, "comboSeries")) {
            issues.add("comboSeries 仅适用于组合图");
        }

        if (!"pivot".equals(family)) {
            if (countFilledDims(config.path("rows")) > 0) {
                issues.add("rows 仅适用于透视表");
            }
            if (countFilledDims(config.path("columns")) > 0) {
                issues.add("columns 仅适用于透视表");
            }
            if (isPresent(config, "pivotTotals")) {
                issues.add("pivotTotals 仅适用于透视表");
            }
        }

        if (!"table".equals(family) && isPresent(config, "tableSort")) {
            issues.add("tableSort 仅适用于表格");
        }

        if (!"cartesian".equals(family) && hasNonEmptyArray(config, "markLines")) {
            issues.add("markLines 仅适用于笛卡尔图");
        }

        if (!"cartesian".equals(family)
                && !"dim_single_metric".equals(family)
                && !"heatmap".equals(family)
                && countFilledDims(config.path("series")) > 0) {
            issues.add("series 槽位不适用于当前图表类型");
        }

        if (!"cartesian".equals(family)
                && !"table".equals(family)
                && hasNonEmptyArray(config, "formatRules")) {
            issues.add("当前图表类型不支持条件格式");
        }

        return issues;
    }

    public static void validate(JsonNode config, String chartType) {
        List<String> issues = collectIssues(config, chartType);
        if (!issues.isEmpty()) {
            throw new BizException(400, String.join("; ", issues));
        }
    }

    private static boolean isPresent(JsonNode config, String field) {
        return config.has(field) && !config.get(field).isNull();
    }

    private static boolean hasNonEmptyArray(JsonNode config, String field) {
        JsonNode node = config.path(field);
        return node.isArray() && !node.isEmpty();
    }

    private static int countFilledDims(JsonNode array) {
        if (!array.isArray()) {
            return 0;
        }
        int n = 0;
        for (JsonNode node : array) {
            if (!node.path("field_name").asText("").isBlank()) {
                n++;
            }
        }
        return n;
    }
}
