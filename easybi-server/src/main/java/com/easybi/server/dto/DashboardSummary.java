package com.easybi.server.dto;

public record DashboardSummary(
        String id,
        String name,
        String description,
        int version,
        boolean published,
        boolean canEdit,
        boolean canResourceManage,
        /** 相对路径 `/public/dashboard/{token}`；仅 published 且当前用户 canResourceManage 时返回 */
        String publishUrl
) {
}
