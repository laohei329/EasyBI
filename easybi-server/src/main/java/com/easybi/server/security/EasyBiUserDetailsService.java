package com.easybi.server.security;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class EasyBiUserDetailsService implements UserDetailsService {

    private final BiUserMapper userMapper;
    private final BiRoleMapper roleMapper;
    private final RolePermissionResolver permissionResolver;

    public EasyBiUserDetailsService(BiUserMapper userMapper,
                                    BiRoleMapper roleMapper,
                                    RolePermissionResolver permissionResolver) {
        this.userMapper = userMapper;
        this.roleMapper = roleMapper;
        this.permissionResolver = permissionResolver;
    }

    @Override
    public UserDetails loadUserByUsername(String principal) throws UsernameNotFoundException {
        if (principal == null || principal.isBlank()) {
            throw new UsernameNotFoundException("User not found");
        }
        if (TenantAuthKeys.hasTenantPrefix(principal)) {
            return buildUserDetails(loadByTenantAndUsername(
                    TenantAuthKeys.tenantFromComposite(principal),
                    TenantAuthKeys.usernameFromComposite(principal)));
        }
        List<BiUser> users = userMapper.selectList(new LambdaQueryWrapper<BiUser>()
                .eq(BiUser::getUsername, principal.trim()));
        if (users.isEmpty()) {
            throw new UsernameNotFoundException("User not found: " + principal);
        }
        if (users.size() > 1) {
            throw new UsernameNotFoundException("Ambiguous username: " + principal);
        }
        return buildUserDetails(users.get(0));
    }

    private BiUser loadByTenantAndUsername(String tenantId, String username) {
        BiUser user = userMapper.selectOne(new LambdaQueryWrapper<BiUser>()
                .eq(BiUser::getTenantId, tenantId)
                .eq(BiUser::getUsername, username));
        if (user == null) {
            throw new UsernameNotFoundException("User not found: " + username);
        }
        return user;
    }

    private UserDetails buildUserDetails(BiUser user) {
        var userRoles = roleMapper.findByUserId(user.getId());
        List<String> roles = userRoles.stream().map(BiRole::getName).toList();
        List<String> roleIds = userRoles.stream().map(BiRole::getId).toList();
        List<String> permissions = permissionResolver.resolveForUser(user.getId());
        boolean active = "active".equalsIgnoreCase(user.getStatus());
        boolean skipRowLevel = roles.stream().anyMatch("admin"::equalsIgnoreCase);
        return new EasyBiUserDetails(
                user.getId(), user.getUsername(), user.getPasswordHash(), roles, roleIds, permissions, active,
                user.getDataScope(), skipRowLevel, user.getTenantId());
    }
}
