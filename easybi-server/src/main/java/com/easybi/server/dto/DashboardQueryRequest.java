package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;

public record DashboardQueryRequest(
        /** null=由服务端 layout scope 解析；空列表=不查询任何图表（Tab 隐藏等） */
        List<String> widgetIds,
        List<RuntimeFilterDto> runtimeFilters,
        Map<String, List<RuntimeFilterDto>> chartFilters,
        /** 设计器草稿：chartId → ChartConfig，覆盖 bi_chart.config */
        Map<String, JsonNode> chartConfigOverrides,
        /** 设计器草稿：未落库的图表元数据（与 chartConfigOverrides 配合） */
        List<DraftChartQueryDto> draftCharts,
        /** Tab 激活页签（widgetId → tabKey），服务端 layout scope 用 */
        Map<String, String> tabActiveKeys,
        /** 查看器视口宽度，窄屏时切换 mobile 画布 */
        Integer viewportWidth,
        /** 设计器 desktop/mobile 画布模式 */
        String layoutMode
) {
}
