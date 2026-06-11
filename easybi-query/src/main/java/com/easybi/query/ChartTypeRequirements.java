package com.easybi.query;

import com.easybi.common.constants.ChartTypes;
import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.JsonNode;

/**
 * 各图表类型字段槽位契约（与前端 chartTypeRequirements.ts 对齐）。
 */
public final class ChartTypeRequirements {

    private ChartTypeRequirements() {
    }

    public static void validateStructure(JsonNode chartConfig, String chartType) {
        chartType = ChartTypes.canonicalChartType(chartType);
        switch (chartType) {
            case "table" -> validateTableStructure(chartConfig);
            case "pivot" -> {
                requireMin(chartConfig.path("rows"), 1, "Pivot requires row dimension");
                requireMin(chartConfig.path("columns"), 1, "Pivot requires column dimension");
                requireMin(chartConfig.path("measures"), 1, "Pivot requires measure");
                requireMax(chartConfig.path("measures"), 1, "Pivot supports one measure");
            }
            case "kpi", "gauge", "progress" -> {
                requireMin(chartConfig.path("measures"), 1, chartType + " requires at least one measure");
                requireMax(chartConfig.path("measures"), 1, chartType + " supports one measure");
                if ("kpi".equals(chartType)) {
                    validateKpiCompare(chartConfig);
                }
            }
            case "heatmap" -> {
                requireMin(chartConfig.path("dimensions"), 1, "Heatmap requires X dimension");
                requireMax(chartConfig.path("dimensions"), 1, "Heatmap supports one X dimension");
                requireMin(chartConfig.path("series"), 1, "Heatmap requires Y dimension (series slot)");
                requireMax(chartConfig.path("series"), 1, "Heatmap supports one Y dimension");
                requireMin(chartConfig.path("measures"), 1, "Heatmap requires measure");
                requireMax(chartConfig.path("measures"), 1, "Heatmap supports one measure");
            }
            case "wordcloud" -> {
                requireMin(chartConfig.path("dimensions"), 1, "Wordcloud requires text dimension");
                requireMax(chartConfig.path("dimensions"), 1, "Wordcloud supports one dimension");
                requireMin(chartConfig.path("measures"), 1, "Wordcloud requires weight measure");
                requireMax(chartConfig.path("measures"), 1, "Wordcloud supports one measure");
            }
            case "map" -> {
                requireMin(chartConfig.path("dimensions"), 1, "Map requires geo dimension");
                requireMax(chartConfig.path("dimensions"), 1, "Map supports one geo dimension");
                requireMin(chartConfig.path("measures"), 1, "Map requires measure");
                requireMax(chartConfig.path("measures"), 1, "Map supports one measure");
            }
            case "pie", "funnel" -> {
                requireMin(chartConfig.path("dimensions"), 1, chartType + " requires dimension");
                requireMax(chartConfig.path("dimensions"), 1, chartType + " supports one dimension");
                requireMin(chartConfig.path("measures"), 1, chartType + " requires measure");
                requireMax(chartConfig.path("measures"), 1, chartType + " supports one measure");
            }
            case "bar", "line", "area", "scatter" -> {
                requireMin(chartConfig.path("dimensions"), 1, chartType + " requires dimension");
                requireMax(chartConfig.path("dimensions"), 1, chartType + " supports one dimension");
                requireMin(chartConfig.path("measures"), 1, chartType + " requires measure");
                requireMax(chartConfig.path("series"), 1, chartType + " supports at most one series dimension");
            }
            case "radar" -> {
                requireMin(chartConfig.path("dimensions"), 1, chartType + " requires dimension");
                requireMax(chartConfig.path("dimensions"), 1, chartType + " supports one dimension");
                requireMin(chartConfig.path("measures"), 1, chartType + " requires measure");
            }
            case "combo" -> {
                requireMin(chartConfig.path("dimensions"), 1, "Combo requires dimension");
                requireMax(chartConfig.path("dimensions"), 1, "Combo supports one dimension");
                requireMax(chartConfig.path("series"), 1, "Combo supports at most one series dimension");
                requireMin(chartConfig.path("measures"), 2, "Combo requires at least two measures");
                validateComboSeries(chartConfig);
            }
            default -> {
                // handled above
            }
        }
    }

    private static void validateTableStructure(JsonNode chartConfig) {
        int measureCount = countFilled(chartConfig.path("measures"));
        if (measureCount == 0) {
            requireMin(chartConfig.path("dimensions"), 1, "Table chart requires explicit columns");
            return;
        }
        validateGroupedTableStructure(chartConfig);
    }

    private static void validateGroupedTableStructure(JsonNode chartConfig) {
        requireMin(chartConfig.path("dimensions"), 1, "Grouped table requires at least one dimension");
        requireMin(chartConfig.path("measures"), 1, "Grouped table requires measure");
    }

    private static void validateKpiCompare(JsonNode chartConfig) {
        JsonNode kpiCompare = chartConfig.path("kpiCompare");
        if (!kpiCompare.path("enabled").asBoolean(false)) {
            return;
        }
        if (kpiCompare.path("dateField").asText("").isBlank()) {
            throw new BizException(400, "KPI compare requires dateField when enabled");
        }
    }

    private static void validateComboSeries(JsonNode chartConfig) {
        JsonNode comboSeries = chartConfig.path("comboSeries");
        if (!comboSeries.isArray() || comboSeries.isEmpty()) {
            return;
        }
        int measureCount = countFilled(chartConfig.path("measures"));
        for (JsonNode b : comboSeries) {
            int idx = b.path("measureIndex").asInt(-1);
            if (idx < 0 || idx >= measureCount) {
                throw new BizException(400, "Combo series measureIndex out of range: " + idx);
            }
        }
    }

    private static int countFilled(JsonNode array) {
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

    private static void requireMin(JsonNode array, int min, String message) {
        if (countFilled(array) < min) {
            throw new BizException(400, message);
        }
    }

    private static void requireMax(JsonNode array, int max, String message) {
        if (countFilled(array) > max) {
            throw new BizException(400, message);
        }
    }
}
