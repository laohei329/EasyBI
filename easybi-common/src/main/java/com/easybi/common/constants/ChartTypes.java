package com.easybi.common.constants;

import java.util.Set;

/** 图表类型白名单（与前端 ChartType、ChartConfigSanitizer 保持一致） */
public final class ChartTypes {

    public static final Set<String> ALL = Set.of(
            "bar", "line", "area", "pie", "scatter", "radar", "funnel", "combo", "gauge", "progress",
            "table", "kpi", "pivot", "map", "heatmap", "wordcloud");

    /** 遗留类型（已合并入 table）；仅用于读取历史数据时规范化 */
    public static final String LEGACY_GROUP_TABLE = "group_table";

    /** 公开发布页允许的图表类型（聚合类；不含明细 table/pivot） */
    public static final Set<String> PUBLIC_ALLOWED = Set.of(
            "bar", "line", "area", "pie", "scatter", "radar", "funnel", "combo",
            "gauge", "progress", "kpi", "map", "heatmap", "wordcloud");

    public static String resolveCanonical(String chartType, String configChartType) {
        String resolved;
        if (configChartType != null && !configChartType.isBlank()) {
            resolved = configChartType;
        } else {
            resolved = chartType != null && !chartType.isBlank() ? chartType : "bar";
        }
        return canonicalChartType(resolved);
    }

    /** 遗留 group_table 已合并入 table；校验/SQL 生成前统一规范化。 */
    public static String canonicalChartType(String chartType) {
        if (LEGACY_GROUP_TABLE.equals(chartType)) {
            return "table";
        }
        return chartType;
    }

    public static boolean isKnownChartType(String chartType) {
        if (chartType == null || chartType.isBlank()) {
            return false;
        }
        return ALL.contains(chartType) || LEGACY_GROUP_TABLE.equals(chartType);
    }

    private ChartTypes() {
    }
}
