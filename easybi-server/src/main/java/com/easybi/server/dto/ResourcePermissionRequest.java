package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;

public record ResourcePermissionRequest(
        @NotBlank String resourceType,
        @NotBlank String resourceId,
        @NotBlank String subjectType,
        @NotBlank String subjectId,
        @NotBlank String permission
) {
}
