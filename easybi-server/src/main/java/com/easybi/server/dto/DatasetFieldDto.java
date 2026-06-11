package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;

public record DatasetFieldDto(
        @NotBlank String fieldName,
        String displayName,
        @NotBlank String dataType,
        String fieldRole,
        Integer sortOrder,
        Boolean isCalculated,
        String formula
) {
}
