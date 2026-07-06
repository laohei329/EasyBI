package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.constants.BuiltinRoles;
import com.easybi.common.constants.PermissionCatalog;
import com.easybi.common.exception.BizException;
import com.easybi.server.audit.Audited;
import com.easybi.server.dto.RoleCreateRequest;
import com.easybi.server.dto.RoleResponse;
import com.easybi.server.dto.RoleUpdateRequest;
import com.easybi.server.entity.BiRole;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserRoleMapper;
import com.easybi.server.security.RolePermissionResolver;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class RoleAdminService {

    private final BiRoleMapper roleMapper;
    private final BiUserRoleMapper userRoleMapper;
    private final UserContextService userContextService;
    private final RolePermissionResolver permissionResolver;
    private final ObjectMapper objectMapper;
    private final QueryCacheInvalidator queryCacheInvalidator;

    public RoleAdminService(BiRoleMapper roleMapper,
                            BiUserRoleMapper userRoleMapper,
                            UserContextService userContextService,
                            RolePermissionResolver permissionResolver,
                            ObjectMapper objectMapper,
                            QueryCacheInvalidator queryCacheInvalidator) {
        this.roleMapper = roleMapper;
        this.userRoleMapper = userRoleMapper;
        this.userContextService = userContextService;
        this.permissionResolver = permissionResolver;
        this.objectMapper = objectMapper;
        this.queryCacheInvalidator = queryCacheInvalidator;
    }

    public List<String> listPermissionOptions() {
        return PermissionCatalog.ALL;
    }

    public List<RoleResponse> list() {
        return roleMapper.selectList(new LambdaQueryWrapper<BiRole>()
                        .orderByAsc(BiRole::getName))
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public RoleResponse get(String id) {
        return toResponse(requireRole(id));
    }

    @Transactional
    @Audited(action = "role.create", resourceType = "role", resourceId = "#result.id()")
    public RoleResponse create(RoleCreateRequest request) {
        String name = request.name().trim();
        if (isBuiltinName(name)) {
            throw new BizException(400, "Reserved role name");
        }
        assertNameAvailable(name, null);
        List<String> permissions = normalizePermissions(request.permissions());

        BiRole role = new BiRole();
        role.setId(UUID.randomUUID().toString());
        role.setName(name);
        role.setDescription(trimToNull(request.description()));
        role.setPermissions(writePermissions(permissions));
        roleMapper.insert(role);
        return toResponse(role);
    }

    @Transactional
    @Audited(action = "role.update", resourceType = "role", resourceId = "#id")
    public RoleResponse update(String id, RoleUpdateRequest request) {
        BiRole role = requireRole(id);
        if (request.description() != null) {
            role.setDescription(trimToNull(request.description()));
        }
        boolean permissionsChanged = false;
        if (request.permissions() != null) {
            if (isBuiltinRole(role)) {
                throw new BizException(400, "Built-in role permissions cannot be modified");
            }
            role.setPermissions(writePermissions(normalizePermissions(request.permissions())));
            permissionsChanged = true;
        }
        roleMapper.updateById(role);
        if (permissionsChanged) {
            evictQueryCacheForRole(id);
        }
        return toResponse(requireRole(id));
    }

    private void evictQueryCacheForRole(String roleId) {
        for (String userId : userRoleMapper.findUserIdsByRoleId(roleId)) {
            queryCacheInvalidator.evictByUser(userId);
        }
    }

    @Transactional
    @Audited(action = "role.delete", resourceType = "role", resourceId = "#id")
    public void delete(String id) {
        BiRole role = requireRole(id);
        if (BuiltinRoles.isBuiltinRoleId(id) || isBuiltinRole(role)) {
            throw new BizException(400, "Built-in role cannot be deleted");
        }
        if (userRoleMapper.countByRoleId(id) > 0) {
            throw new BizException(409, "Role is assigned to users");
        }
        roleMapper.deleteById(id);
    }

    private BiRole requireRole(String id) {
        BiRole role = roleMapper.selectById(id);
        if (role == null) {
            throw new BizException(404, "Role not found");
        }
        return role;
    }

    private void assertNameAvailable(String name, String excludeRoleId) {
        BiRole existing = roleMapper.selectOne(new LambdaQueryWrapper<BiRole>()
                .eq(BiRole::getName, name));
        if (existing != null && (excludeRoleId == null || !excludeRoleId.equals(existing.getId()))) {
            throw new BizException(409, "Role name already exists");
        }
    }

    static boolean isBuiltinRole(BiRole role) {
        return role != null && BuiltinRoles.isBuiltinRoleId(role.getId());
    }

    /** 创建角色时保留显示名（与种子 admin/viewer 区分）。 */
    static boolean isBuiltinName(String name) {
        if (name == null) {
            return false;
        }
        String normalized = name.trim().toLowerCase(Locale.ROOT);
        return "admin".equals(normalized) || "viewer".equals(normalized);
    }

    private List<String> normalizePermissions(List<String> permissions) {
        if (permissions == null || permissions.isEmpty()) {
            throw new BizException(400, "At least one permission is required");
        }
        Set<String> allowed = new LinkedHashSet<>(PermissionCatalog.ALL);
        Set<String> normalized = new LinkedHashSet<>();
        for (String permission : permissions) {
            if (permission == null || permission.isBlank()) {
                continue;
            }
            String trimmed = permission.trim();
            if (!allowed.contains(trimmed)) {
                throw new BizException(400, "Unknown permission: " + trimmed);
            }
            normalized.add(trimmed);
        }
        if (normalized.isEmpty()) {
            throw new BizException(400, "At least one permission is required");
        }
        return List.copyOf(normalized);
    }

    private String writePermissions(List<String> permissions) {
        try {
            return objectMapper.writeValueAsString(permissions);
        } catch (JsonProcessingException e) {
            throw new BizException(500, "Failed to serialize permissions");
        }
    }

    private RoleResponse toResponse(BiRole role) {
        return new RoleResponse(
                role.getId(),
                role.getName(),
                role.getDescription(),
                permissionResolver.parsePermissions(role.getPermissions()),
                isBuiltinRole(role));
    }

    private static String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
