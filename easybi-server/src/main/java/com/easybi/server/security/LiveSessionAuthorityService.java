package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.dto.AuthSessionResponse;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 从数据库实时解析用户角色/权限，并刷新当前请求的 SecurityContext。
 */
@Service
public class LiveSessionAuthorityService {

    private final BiUserMapper userMapper;
    private final BiRoleMapper roleMapper;
    private final RolePermissionResolver permissionResolver;

    public LiveSessionAuthorityService(BiUserMapper userMapper,
                                       BiRoleMapper roleMapper,
                                       RolePermissionResolver permissionResolver) {
        this.userMapper = userMapper;
        this.roleMapper = roleMapper;
        this.permissionResolver = permissionResolver;
    }

    public AuthSessionResponse buildSessionResponse(String userId) {
        LiveAuthority authority = resolveLiveAuthority(userId);
        refreshSecurityContext(authority.userDetails());
        return toSessionResponse(authority);
    }

    public EasyBiUserDetails resolveAndRefreshContext(String userId) {
        LiveAuthority authority = resolveLiveAuthority(userId);
        refreshSecurityContext(authority.userDetails());
        return authority.userDetails();
    }

    public List<String> resolveLivePermissions(String userId) {
        return permissionResolver.resolveForUser(userId);
    }

    private LiveAuthority resolveLiveAuthority(String userId) {
        BiUser user = userMapper.selectById(userId);
        if (user == null || !"active".equalsIgnoreCase(user.getStatus())) {
            throw new BizException(401, "Unauthorized");
        }
        var userRoles = roleMapper.findByUserId(userId);
        List<String> roles = userRoles.stream().map(BiRole::getName).toList();
        List<String> roleIds = userRoles.stream().map(BiRole::getId).toList();
        List<String> permissions = permissionResolver.resolveForUser(userId);
        boolean skipRowLevel = roles.stream().anyMatch("admin"::equalsIgnoreCase);
        EasyBiUserDetails details = new EasyBiUserDetails(
                user.getId(),
                user.getUsername(),
                user.getPasswordHash(),
                roles,
                roleIds,
                permissions,
                true,
                user.getDataScope(),
                skipRowLevel,
                user.getTenantId());
        boolean mustChangePassword = SeedCredentials.isSeedPassword(user.getPasswordHash());
        return new LiveAuthority(user, details, mustChangePassword);
    }

    private static AuthSessionResponse toSessionResponse(LiveAuthority authority) {
        BiUser user = authority.user();
        EasyBiUserDetails details = authority.userDetails();
        return new AuthSessionResponse(
                "Bearer",
                0,
                details.getUsername(),
                user.getDisplayName() != null ? user.getDisplayName() : details.getUsername(),
                details.getTenantId(),
                details.getRoles(),
                details.getPermissions(),
                authority.mustChangePassword(),
                List.of());
    }

    private static void refreshSecurityContext(EasyBiUserDetails details) {
        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(details, null, details.getAuthorities());
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }

    private record LiveAuthority(BiUser user, EasyBiUserDetails userDetails, boolean mustChangePassword) {
    }
}
