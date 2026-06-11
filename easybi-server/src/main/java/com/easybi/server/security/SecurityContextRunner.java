package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.List;

/** 在异步任务等无 HTTP 上下文场景，按 userId/tenantId 恢复 SecurityContext。 */
@Component
public class SecurityContextRunner {

    private final BiUserMapper userMapper;
    private final BiRoleMapper roleMapper;
    private final RolePermissionResolver permissionResolver;

    public SecurityContextRunner(BiUserMapper userMapper,
                                 BiRoleMapper roleMapper,
                                 RolePermissionResolver permissionResolver) {
        this.userMapper = userMapper;
        this.roleMapper = roleMapper;
        this.permissionResolver = permissionResolver;
    }

    public void runAs(String userId, String tenantId, Runnable action) {
        EasyBiUserDetails details = loadUserDetails(userId, tenantId);
        var auth = new UsernamePasswordAuthenticationToken(details, null, details.getAuthorities());
        SecurityContextHolder.getContext().setAuthentication(auth);
        try {
            action.run();
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private EasyBiUserDetails loadUserDetails(String userId, String tenantId) {
        if (userId == null || userId.isBlank() || "__anonymous__".equals(userId)) {
            throw new BizException(403, "Invalid export user context");
        }
        BiUser user = userMapper.selectById(userId);
        if (user == null || !"active".equalsIgnoreCase(user.getStatus())) {
            throw new BizException(403, "Export user not found");
        }
        String userTenant = user.getTenantId() != null ? user.getTenantId() : "default";
        if (tenantId != null && !tenantId.isBlank() && !tenantId.equals(userTenant)) {
            throw new BizException(403, "Export tenant mismatch");
        }
        var userRoles = roleMapper.findByUserId(userId);
        List<String> roles = userRoles.stream().map(BiRole::getName).toList();
        List<String> roleIds = userRoles.stream().map(BiRole::getId).toList();
        List<String> permissions = permissionResolver.resolveForUser(userId);
        boolean skipRowLevel = roles.stream().anyMatch("admin"::equalsIgnoreCase);
        return new EasyBiUserDetails(
                userId,
                user.getUsername(),
                "",
                roles,
                roleIds,
                permissions,
                true,
                user.getDataScope(),
                skipRowLevel,
                userTenant);
    }
}
