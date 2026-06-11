package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record DatasetRequest(
        @NotBlank String name,
        @NotBlank String sourceId,
        @NotBlank String datasetType,
        @NotNull JsonNode queryConfig,
        String description,
        String categoryId,
        Integer cacheTtl,
        /** 允许在 requireAuth=false 的公开仪表盘中使用 */
        Boolean publishSafe,
        @Valid List<DatasetFieldDto> fields,
        @Valid List<DatasetRelationDto> relations
) {
}
