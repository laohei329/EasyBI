package com.easybi.server.security;

import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LiveSessionAuthorityServiceTest {

    @Mock
    BiUserMapper userMapper;
    @Mock
    BiRoleMapper roleMapper;
    @Mock
    RolePermissionResolver permissionResolver;

    LiveSessionAuthorityService service;

    @BeforeEach
    void setUp() {
        service = new LiveSessionAuthorityService(userMapper, roleMapper, permissionResolver);
    }

    @Test
    void buildSessionResponseLoadsPermissionsFromDb() {
        BiUser user = new BiUser();
        user.setId("user-1");
        user.setUsername("admin");
        user.setDisplayName("Admin");
        user.setStatus("active");
        user.setPasswordHash(SeedCredentials.ADMIN_HASH);
        BiRole role = adminRole();
        when(userMapper.selectById("user-1")).thenReturn(user);
        when(roleMapper.findByUserId("user-1")).thenReturn(List.of(role));
        when(permissionResolver.mergePermissions(List.of(role)))
                .thenReturn(List.of("dashboard:manage", "audit:view"));

        var session = service.buildSessionResponse("user-1");

        assertEquals(List.of("dashboard:manage", "audit:view"), session.permissions());
        assertTrue(session.mustChangePassword());
    }

    @Test
    void resolveLivePermissionsMergesRolePermissions() {
        BiRole role = new BiRole();
        role.setPermissions("[\"dataset:view\"]");
        when(roleMapper.findByUserId("user-1")).thenReturn(List.of(role));
        when(permissionResolver.mergePermissions(List.of(role))).thenReturn(List.of("dataset:view"));
        assertEquals(List.of("dataset:view"), service.resolveLivePermissions("user-1"));
    }

    @Test
    void resolveLivePermissionsReturnsEmptyWhenNone() {
        when(roleMapper.findByUserId("user-1")).thenReturn(List.of());
        when(permissionResolver.mergePermissions(List.of())).thenReturn(List.of());
        assertTrue(service.resolveLivePermissions("user-1").isEmpty());
    }

    @Test
    void skipRowLevelFollowsAdminRoleId() {
        BiUser user = new BiUser();
        user.setId("user-1");
        user.setUsername("custom");
        user.setStatus("active");
        user.setPasswordHash("hash");
        BiRole role = adminRole();
        when(userMapper.selectById("user-1")).thenReturn(user);
        when(roleMapper.findByUserId("user-1")).thenReturn(List.of(role));
        when(permissionResolver.mergePermissions(List.of(role))).thenReturn(List.of());

        EasyBiUserDetails details = service.resolveAndRefreshContext("user-1");
        assertTrue(details.isSkipRowLevel());
    }

    @Test
    void skipRowLevelFalseForNonAdminRoleId() {
        BiUser user = new BiUser();
        user.setId("user-2");
        user.setUsername("admin");
        user.setStatus("active");
        user.setPasswordHash("hash");
        BiRole fakeAdminName = new BiRole();
        fakeAdminName.setId("role-custom");
        fakeAdminName.setName("admin");
        when(userMapper.selectById("user-2")).thenReturn(user);
        when(roleMapper.findByUserId("user-2")).thenReturn(List.of(fakeAdminName));
        when(permissionResolver.mergePermissions(List.of(fakeAdminName))).thenReturn(List.of());

        EasyBiUserDetails details = service.resolveAndRefreshContext("user-2");
        assertFalse(details.isSkipRowLevel());
    }

    @Test
    void resolveAuthenticationDetailsStripsPasswordHash() {
        BiUser user = new BiUser();
        user.setId("user-1");
        user.setUsername("alice");
        user.setStatus("active");
        user.setPasswordHash("secret-hash");
        when(userMapper.selectById("user-1")).thenReturn(user);
        when(roleMapper.findByUserId("user-1")).thenReturn(List.of());
        when(permissionResolver.mergePermissions(anyList())).thenReturn(List.of());

        EasyBiUserDetails details = service.resolveAuthenticationDetails("user-1");
        assertEquals("", details.getPassword());
    }

    @Test
    void resolveUserDetailsHonorsInactiveStatus() {
        BiUser user = new BiUser();
        user.setId("user-3");
        user.setUsername("disabled");
        user.setStatus("disabled");
        user.setPasswordHash("hash");
        when(roleMapper.findByUserId("user-3")).thenReturn(List.of());
        when(permissionResolver.mergePermissions(List.of())).thenReturn(List.of());

        EasyBiUserDetails details = service.resolveUserDetails(user);
        assertEquals(false, details.isEnabled());
        assertEquals("hash", details.getPassword());
    }

    private static BiRole adminRole() {
        BiRole role = new BiRole();
        role.setId("role-admin");
        role.setName("admin");
        role.setPermissions("[\"dashboard:manage\",\"audit:view\"]");
        return role;
    }
}
