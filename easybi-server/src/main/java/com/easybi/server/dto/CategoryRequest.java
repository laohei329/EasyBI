package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;

public record CategoryRequest(
        @NotBlank String name,
        String parentId,
        @NotBlank String categoryType,
        Integer sortOrder
) {
}
