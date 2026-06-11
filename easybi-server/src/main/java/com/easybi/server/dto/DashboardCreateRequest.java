package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;

public record DashboardCreateRequest(
        @NotBlank String name,
        String description,
        String categoryId
) {
}
