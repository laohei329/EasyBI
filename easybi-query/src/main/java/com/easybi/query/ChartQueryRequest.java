package com.easybi.query;

import com.fasterxml.jackson.databind.JsonNode;

public record ChartQueryRequest(
        String chartId,
        String datasetId,
        String chartType,
        JsonNode chartConfig
) {
}
