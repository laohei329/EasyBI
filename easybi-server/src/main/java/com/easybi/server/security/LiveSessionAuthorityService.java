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

    /**
     * 构建认证用 UserDetails（不含密码哈希，适用于 JWT 过滤器 / WebSocket / 异步任务）。
     */
    public EasyBiUserDetails resolveAuthenticationDetails(String userId) {
        LiveAuthority authority = resolveLiveAuthority(userId);
        EasyBiUserDetails src = authority.userDetails();
        return withoutPasswordHash(src);
    }

    public List<String> resolveLivePermissions(String userId) {
        return permissionResolver.mergePermissions(roleMapper.findByUserId(userId));
    }

    /**
     * 从已加载的 {@link BiUser} 构建 UserDetails（含密码哈希，供登录认证使用）。
     */
    public EasyBiUserDetails resolveUserDetails(BiUser user) {
        var userRoles = roleMapper.findByUserId(user.getId());
        List<String> roles = userRoles.stream().map(BiRole::getName).toList();
        List<String> roleIds = userRoles.stream().map(BiRole::getId).toList();
        List<String> permissions = permissionResolver.mergePermissions(userRoles);
        boolean active = "active".equalsIgnoreCase(user.getStatus());
        boolean skipRowLevel = AuthorityFlags.skipRowLevel(roleIds);
        return new EasyBiUserDetails(
                user.getId(),
                user.getUsername(),
                user.getPasswordHash(),
                roles,
                roleIds,
                permissions,
                active,
                user.getDataScope(),
                skipRowLevel);
    }

    private LiveAuthority resolveLiveAuthority(String userId) {
        BiUser user = userMapper.selectById(userId);
        if (user == null || !"active".equalsIgnoreCase(user.getStatus())) {
            throw new BizException(401, "Unauthorized");
        }
        EasyBiUserDetails details = resolveUserDetails(user);
        boolean mustChangePassword = SeedCredentials.isSeedPassword(user.getPasswordHash());
        return new LiveAuthority(user, details, mustChangePassword);
    }

    private static EasyBiUserDetails withoutPasswordHash(EasyBiUserDetails src) {
        return new EasyBiUserDetails(
                src.getUserId(),
                src.getUsername(),
                "",
                src.getRoles(),
                src.getRoleIds(),
                src.getPermissions(),
                src.isEnabled(),
                src.getDataScopeJson(),
                src.isSkipRowLevel());
    }

    private static AuthSessionResponse toSessionResponse(LiveAuthority authority) {
        BiUser user = authority.user();
        EasyBiUserDetails details = authority.userDetails();
        return new AuthSessionResponse(
                "Bearer",
                0,
                details.getUsername(),
                user.getDisplayName() != null ? user.getDisplayName() : details.getUsername(),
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
