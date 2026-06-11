package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * 设计器草稿图表：尚未写入 bi_chart，但需在画布批量查询中渲染。
 */
public record DraftChartQueryDto(
        @NotBlank String chartId,
        @NotBlank String datasetId,
        @NotBlank String chartType,
        String widgetId
) {
}
