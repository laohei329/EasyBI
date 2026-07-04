package com.easybi.server.dto;

import jakarta.validation.constraints.Size;

import java.util.List;

public record UserUpdateRequest(
        @Size(max = 200)
        String displayName,
        @Size(max = 20)
        String status,
        @Size(min = 8, max = 100)
        String password,
        List<String> roleIds
) {
}
