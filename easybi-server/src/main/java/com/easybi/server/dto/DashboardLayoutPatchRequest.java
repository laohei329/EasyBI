package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotNull;

public record DashboardLayoutPatchRequest(
        @NotNull Integer version,
        @NotNull JsonNode layoutConfig
) {
}
