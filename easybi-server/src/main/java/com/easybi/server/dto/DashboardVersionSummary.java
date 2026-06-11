package com.easybi.server.dto;

import java.time.LocalDateTime;

public record DashboardVersionSummary(
        String id,
        int version,
        String createdBy,
        LocalDateTime createdAt
) {
}
