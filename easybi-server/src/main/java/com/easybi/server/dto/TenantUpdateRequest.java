package com.easybi.server.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record TenantUpdateRequest(
        @Size(max = 100)
        String name,
        @Pattern(regexp = "active|suspended", message = "status must be active or suspended")
        String status,
        @Size(max = 20)
        String plan
) {
}
