package com.easybi.query;

/**
 * 图表配置族（与前端 chartConfigFamilies.ts / CHART_TYPE_FAMILY 对齐）。
 */
public final class ChartFamilies {

    private ChartFamilies() {
    }

    public static String of(String chartType) {
        if (chartType == null || chartType.isBlank()) {
            return "cartesian";
        }
        return switch (chartType) {
            case "bar", "line", "area", "scatter", "radar", "combo" -> "cartesian";
            case "pie", "funnel", "map", "wordcloud" -> "dim_single_metric";
            case "gauge", "progress", "kpi" -> "metric_only";
            case "heatmap" -> "heatmap";
            case "table", "group_table" -> "table";
            case "pivot" -> "pivot";
            default -> "cartesian";
        };
    }
}
