package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;

/** {@code POST /api/v1/auth/login} 请求体。租户由用户记录决定，登录时不传。 */
public record LoginRequest(
        @NotBlank String username,
        @NotBlank String password
) {
}
