package com.easybi.server.dto;

import java.time.LocalDateTime;

public record ExportTaskResponse(
        String id,
        String taskType,
        String resourceType,
        String resourceId,
        String status,
        int progress,
        String errorMessage,
        LocalDateTime expiresAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
