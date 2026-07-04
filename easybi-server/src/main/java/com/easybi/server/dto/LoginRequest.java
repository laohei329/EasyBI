package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;

/** {@code POST /api/v1/auth/login} 请求体。 */
public record LoginRequest(
        @NotBlank String username,
        @NotBlank String password
) {
}
