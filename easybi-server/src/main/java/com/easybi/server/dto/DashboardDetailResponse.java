package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;

public record DashboardDetailResponse(
        String id,
        String name,
        String description,
        int version,
        boolean published,
        String publishToken,
        JsonNode layoutConfig,
        JsonNode themeConfig,
        List<ChartDto> charts,
        boolean canEdit,
        boolean canResourceManage
) {
}
