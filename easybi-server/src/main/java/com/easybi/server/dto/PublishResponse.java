package com.easybi.server.dto;

import java.time.LocalDateTime;

public record PublishResponse(
        String dashboardId,
        String publishToken,
        String publishUrl,
        int version,
        LocalDateTime publishTokenExpiresAt
) {
}
