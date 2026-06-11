package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record DatasetRelationDto(
        @NotBlank String leftTable,
        @NotBlank String rightTable,
        @NotBlank String joinType,
        @NotNull JsonNode joinCondition,
        Integer sortOrder
) {
}
