package com.easybi.server.dto;

import java.time.LocalDateTime;

public record DataSourceResponse(
        String id,
        String name,
        String sourceType,
        String status,
        DataSourceConfigDto config,
        Integer maxPoolSize,
        Integer queryTimeoutMs,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        boolean canManage,
        boolean canResourceManage
) {
}
