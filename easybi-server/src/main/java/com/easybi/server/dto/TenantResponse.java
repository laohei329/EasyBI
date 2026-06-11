package com.easybi.server.dto;

import java.time.LocalDateTime;

public record TenantResponse(
        String id,
        String name,
        String status,
        String plan,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
