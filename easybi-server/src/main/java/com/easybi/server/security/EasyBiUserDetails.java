package com.easybi.server.security;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;

/**
 * Spring Security 用户主体，携带 EasyBI 用户 ID、角色与权限列表。
 */
public class EasyBiUserDetails implements UserDetails {

    private final String userId;
    private final String username;
    private final String passwordHash;
    private final List<String> roles;
    private final List<String> roleIds;
    private final List<String> permissions;
    private final boolean active;
    private final String dataScopeJson;
    private final boolean skipRowLevel;
    private final String tenantId;

    public EasyBiUserDetails(String userId, String username, String passwordHash,
                             List<String> roles, List<String> permissions, boolean active) {
        this(userId, username, passwordHash, roles, List.of(), permissions, active, null, false,
                com.easybi.common.EasyBIConstants.DEFAULT_TENANT_ID);
    }

    public EasyBiUserDetails(String userId, String username, String passwordHash,
                             List<String> roles, List<String> roleIds, List<String> permissions,
                             boolean active, String dataScopeJson, boolean skipRowLevel) {
        this(userId, username, passwordHash, roles, roleIds, permissions, active, dataScopeJson,
                skipRowLevel, com.easybi.common.EasyBIConstants.DEFAULT_TENANT_ID);
    }

    public EasyBiUserDetails(String userId, String username, String passwordHash,
                             List<String> roles, List<String> roleIds, List<String> permissions,
                             boolean active, String dataScopeJson, boolean skipRowLevel, String tenantId) {
        this.userId = userId;
        this.username = username;
        this.passwordHash = passwordHash;
        this.roles = roles != null ? List.copyOf(roles) : List.of();
        this.roleIds = roleIds != null ? List.copyOf(roleIds) : List.of();
        this.permissions = permissions != null ? List.copyOf(permissions) : List.of();
        this.active = active;
        this.dataScopeJson = dataScopeJson;
        this.skipRowLevel = skipRowLevel;
        this.tenantId = tenantId != null && !tenantId.isBlank()
                ? tenantId
                : com.easybi.common.EasyBIConstants.DEFAULT_TENANT_ID;
    }

    public String getUserId() {
        return userId;
    }

    public List<String> getPermissions() {
        return permissions;
    }

    public List<String> getRoles() {
        return roles;
    }

    public List<String> getRoleIds() {
        return roleIds;
    }

    public String getDataScopeJson() {
        return dataScopeJson;
    }

    public boolean isSkipRowLevel() {
        return skipRowLevel;
    }

    public String getTenantId() {
        return tenantId;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return roles.stream().map(r -> new SimpleGrantedAuthority("ROLE_" + r)).toList();
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return username;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return active;
    }
}
