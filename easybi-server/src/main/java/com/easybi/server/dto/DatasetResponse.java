package com.easybi.server.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.time.LocalDateTime;
import java.util.List;

public record DatasetResponse(
        String id,
        String name,
        String sourceId,
        String datasetType,
        JsonNode queryConfig,
        Integer cacheTtl,
        JsonNode schemaSnapshot,
        String description,
        boolean publishSafe,
        List<DatasetFieldDto> fields,
        List<DatasetRelationDto> relations,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        boolean canManage,
        boolean canResourceManage
) {
}
