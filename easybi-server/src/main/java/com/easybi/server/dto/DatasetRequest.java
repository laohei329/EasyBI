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
        Integer cacheTtl,
        @Valid List<DatasetFieldDto> fields,
        @Valid List<DatasetRelationDto> relations
) {
}
