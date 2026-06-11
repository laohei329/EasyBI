package com.easybi.server.dto;

import java.time.LocalDateTime;

public record ResourcePermissionResponse(
        String id,
        String resourceType,
        String resourceId,
        String subjectType,
        String subjectId,
        String permission,
        LocalDateTime createdAt
) {
}
