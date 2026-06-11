package com.easybi.server.dto;

import java.util.List;

/** 登录 / 改密 / 刷新：会话 JSON + 仅 Controller 写入 Cookie 的 JWT（不序列化到响应体）。 */
public record AuthResult(
        AuthSessionResponse session,
        String accessToken,
        String refreshToken
) {
    public AuthResult withWarnings(List<String> warnings) {
        return new AuthResult(session.withWarnings(warnings), accessToken, refreshToken);
    }
}
