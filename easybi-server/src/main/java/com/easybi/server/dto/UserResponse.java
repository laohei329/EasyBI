package com.easybi.server.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public record UserResponse(
        String id,
        String username,
        String displayName,
        String status,
        List<String> roleIds,
        List<String> roleNames
) {
}
