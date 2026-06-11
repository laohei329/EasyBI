package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;

import java.util.List;

/**
 * 单图查询：默认从 bi_chart 加载配置；设计器可传 chartConfig 草稿预览（需 dashboard:manage）。
 */
public record ChartQueryApiRequest(
        @NotBlank String chartId,
        JsonNode chartConfig,
        List<RuntimeFilterDto> runtimeFilters
) {
}
