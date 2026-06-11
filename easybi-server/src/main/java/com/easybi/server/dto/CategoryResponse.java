package com.easybi.server.dto;

import java.time.LocalDateTime;

public record CategoryResponse(
        String id,
        String name,
        String parentId,
        String categoryType,
        int sortOrder,
        LocalDateTime createdAt
) {
}
