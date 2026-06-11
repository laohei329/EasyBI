package com.easybi.server.dto;

/** 登录页可选租户列表（不含敏感字段）。 */
public record TenantPublicResponse(
        String id,
        String name
) {
}
