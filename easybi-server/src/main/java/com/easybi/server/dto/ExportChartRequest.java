package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;

public record ExportChartRequest(
        List<RuntimeFilterDto> runtimeFilters,
        Map<String, List<RuntimeFilterDto>> chartFilters,
        Map<String, JsonNode> chartConfigOverrides
) {
}
