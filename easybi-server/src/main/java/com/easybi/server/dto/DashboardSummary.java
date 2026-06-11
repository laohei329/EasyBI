package com.easybi.server.dto;

public record DashboardSummary(
        String id,
        String name,
        String description,
        String categoryId,
        int version,
        boolean published,
        boolean publishRequireAuth
) {
}
