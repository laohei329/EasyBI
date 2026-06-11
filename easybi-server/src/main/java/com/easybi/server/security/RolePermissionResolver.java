package com.easybi.server.security;

import com.easybi.server.entity.BiRole;
import com.easybi.server.mapper.BiRoleMapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * 从 {@code bi_role.permissions} JSON 聚合用户权限。
 */
@Component
public class RolePermissionResolver {

    private static final TypeReference<List<String>> PERMISSION_LIST = new TypeReference<>() {};

    private final BiRoleMapper roleMapper;
    private final ObjectMapper objectMapper;

    public RolePermissionResolver(BiRoleMapper roleMapper, ObjectMapper objectMapper) {
        this.roleMapper = roleMapper;
        this.objectMapper = objectMapper;
    }

    public List<String> resolveForUser(String userId) {
        Set<String> merged = new LinkedHashSet<>();
        for (BiRole role : roleMapper.findByUserId(userId)) {
            merged.addAll(parsePermissions(role.getPermissions()));
        }
        return List.copyOf(merged);
    }

    public List<String> parsePermissions(String permissionsJson) {
        if (permissionsJson == null || permissionsJson.isBlank()) {
            return List.of();
        }
        try {
            List<String> list = objectMapper.readValue(permissionsJson, PERMISSION_LIST);
            return list != null ? list : List.of();
        } catch (Exception e) {
            return List.of();
        }
    }
}
