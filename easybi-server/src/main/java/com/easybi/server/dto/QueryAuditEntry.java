package com.easybi.server.dto;

import java.time.LocalDateTime;

public record QueryAuditEntry(
        String id,
        String userId,
        String username,
        String chartId,
        String datasetId,
        String sqlPreview,
        Integer queryTimeMs,
        Integer rowCount,
        Integer rowLimit,
        Boolean truncated,
        Boolean cacheHit,
        String errorMessage,
        LocalDateTime createdAt
) {
}
