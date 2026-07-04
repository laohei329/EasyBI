package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record UserCreateRequest(
        @NotBlank
        @Size(min = 2, max = 100)
        String username,
        @NotBlank
        @Size(min = 8, max = 100)
        String password,
        @Size(max = 200)
        String displayName,
        @NotEmpty
        List<String> roleIds
) {
}
