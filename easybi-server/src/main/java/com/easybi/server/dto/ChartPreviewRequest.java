package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;

import java.util.List;

/**
 * 设计器实时预览：按数据集 + 草稿 config 查询，不要求 bi_chart 已落库。
 */
public record ChartPreviewRequest(
        @NotBlank String datasetId,
        @NotBlank String chartType,
        JsonNode chartConfig,
        String chartId,
        List<RuntimeFilterDto> runtimeFilters
) {
}
