package com.easybi.server.dto;

public record TenantCreateResponse(
        TenantResponse tenant,
        String adminUsername
) {
}
