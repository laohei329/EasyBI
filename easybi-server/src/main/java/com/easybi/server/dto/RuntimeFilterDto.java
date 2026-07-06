package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/**
 * 仪表盘运行时筛选（全局筛选器、联动），合并进 ChartConfig.filters 后生成 WHERE。
 */
public record RuntimeFilterDto(
        @NotBlank
        @Pattern(regexp = "^[a-zA-Z_][a-zA-Z0-9_]{0,63}$", message = "Invalid field name")
        String fieldName,
        @Pattern(regexp = "eq|between|in", message = "Supported ops: eq, between, in")
        String op,
        String value,
        String valueTo,
        java.util.List<String> values
) {
    public RuntimeFilterDto {
        if (op == null || op.isBlank()) {
            op = "eq";
        }
    }
}
