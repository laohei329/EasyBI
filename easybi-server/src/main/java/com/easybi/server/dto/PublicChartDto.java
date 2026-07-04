package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;

/** 公开仪表盘 metadata 中的图表项（不含 datasetId，避免泄露内部数据集标识）。 */
public record PublicChartDto(
        String id,
        String widgetId,
        String chartType,
        String title,
        JsonNode config
) {
}
