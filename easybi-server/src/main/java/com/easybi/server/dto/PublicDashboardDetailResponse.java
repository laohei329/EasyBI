package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;

/** 公开链接 metadata 响应（不含 publishToken、ACL 字段与 datasetId）。 */
public record PublicDashboardDetailResponse(
        String id,
        String name,
        String description,
        int version,
        boolean published,
        boolean publishRequireAuth,
        JsonNode layoutConfig,
        JsonNode themeConfig,
        List<PublicChartDto> charts
) {
}
