package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record DashboardSaveRequest(
        @NotNull Integer version,
        @NotBlank String name,
        String description,
        String categoryId,
        @NotNull JsonNode layoutConfig,
        JsonNode themeConfig,
        @Valid List<ChartDto> charts
) {
}
