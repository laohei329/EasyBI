package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record RoleCreateRequest(
        @NotBlank
        @Size(min = 2, max = 100)
        @Pattern(regexp = "^[a-zA-Z][a-zA-Z0-9_-]*$", message = "name must start with letter")
        String name,
        @Size(max = 500)
        String description,
        @NotEmpty
        List<String> permissions
) {
}
