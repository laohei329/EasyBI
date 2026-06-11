package com.easybi.server.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record DataSourceRequest(
        @NotBlank String name,
        @NotBlank String sourceType,
        @NotNull @Valid DataSourceConfigDto config,
        Integer maxPoolSize,
        Integer queryTimeoutMs,
        String categoryId
) {
}
