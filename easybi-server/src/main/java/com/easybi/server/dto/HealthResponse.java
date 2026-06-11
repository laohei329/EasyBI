package com.easybi.server.dto;

/** {@code GET /api/v1/health} 响应 data 结构。 */
public record HealthResponse(
        String status,
        String service
) {
}
