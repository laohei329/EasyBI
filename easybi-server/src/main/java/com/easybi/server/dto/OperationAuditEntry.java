package com.easybi.server.dto;

import java.time.LocalDateTime;

public record OperationAuditEntry(
        String id,
        String userId,
        String username,
        String action,
        String resourceType,
        String resourceId,
        String detail,
        String ip,
        Boolean success,
        String errorMessage,
        LocalDateTime createdAt
) {
}
