package com.easybi.server.dto;

public record DashboardSummary(
        String id,
        String name,
        String description,
        int version,
        boolean published,
        boolean publishRequireAuth,
        boolean canEdit,
        boolean canResourceManage
) {
}
