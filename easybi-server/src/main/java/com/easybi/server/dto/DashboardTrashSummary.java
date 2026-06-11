package com.easybi.server.dto;

import java.time.LocalDateTime;

public record DashboardTrashSummary(
        String id,
        String name,
        String description,
        int version,
        LocalDateTime deletedAt
) {
}
