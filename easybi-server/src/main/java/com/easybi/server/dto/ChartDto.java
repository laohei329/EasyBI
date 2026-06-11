package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ChartDto(
        String id,
        @NotBlank String widgetId,
        @NotBlank String datasetId,
        @NotBlank String chartType,
        String title,
        @NotNull JsonNode config
) {
}
