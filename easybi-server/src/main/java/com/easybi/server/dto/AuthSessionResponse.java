package com.easybi.server.dto;

import java.util.List;

/** 登录 / 刷新 / session 响应（Token 仅通过 HttpOnly Cookie 下发，不在 JSON 中返回）。 */
public record AuthSessionResponse(
        String tokenType,
        long expiresInSeconds,
        String username,
        String displayName,
        String tenantId,
        List<String> roles,
        List<String> permissions,
        boolean mustChangePassword,
        List<String> warnings
) {
    public AuthSessionResponse withWarnings(List<String> warnings) {
        return new AuthSessionResponse(
                tokenType,
                expiresInSeconds,
                username,
                displayName,
                tenantId,
                roles,
                permissions,
                mustChangePassword,
                warnings);
    }
}
