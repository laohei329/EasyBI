package com.easybi.server.dto;

import jakarta.validation.constraints.Size;

import java.util.List;

public record RoleUpdateRequest(
        @Size(max = 500)
        String description,
        List<String> permissions
) {
}
