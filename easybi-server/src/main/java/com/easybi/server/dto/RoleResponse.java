package com.easybi.server.dto;

import java.util.List;

public record RoleResponse(
        String id,
        String name,
        String description,
        List<String> permissions,
        boolean builtin
) {
}
