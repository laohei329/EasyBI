package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record TenantCreateRequest(
        @NotBlank
        @Size(min = 2, max = 36)
        @Pattern(regexp = "^[a-z][a-z0-9_-]*$", message = "id must be lowercase slug")
        String id,
        @NotBlank
        @Size(max = 100)
        String name,
        @Size(max = 20)
        String plan,
        /** 首个管理员用户名，默认 admin */
        @Size(min = 2, max = 100)
        String adminUsername,
        @NotBlank
        @Size(min = 6, max = 100)
        String adminPassword,
        @Size(max = 200)
        String adminDisplayName
) {
}
