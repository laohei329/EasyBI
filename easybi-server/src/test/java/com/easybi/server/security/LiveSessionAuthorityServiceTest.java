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
import static org.mockito.Mockito.verify;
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
        user.setTenantId("default");
        user.setPasswordHash(SeedCredentials.ADMIN_HASH);
        when(userMapper.selectById("user-1")).thenReturn(user);
        when(roleMapper.findByUserId("user-1")).thenReturn(List.of(adminRole()));
        when(permissionResolver.resolveForUser("user-1"))
                .thenReturn(List.of("dashboard:manage", "audit:view"));

        var session = service.buildSessionResponse("user-1");

        assertEquals(List.of("dashboard:manage", "audit:view"), session.permissions());
        assertTrue(session.mustChangePassword());
        verify(permissionResolver).resolveForUser("user-1");
    }

    @Test
    void resolveLivePermissionsDelegatesToResolver() {
        when(permissionResolver.resolveForUser("user-1")).thenReturn(List.of("dataset:view"));
        assertEquals(List.of("dataset:view"), service.resolveLivePermissions("user-1"));
    }

    @Test
    void resolveLivePermissionsReturnsEmptyWhenNone() {
        when(permissionResolver.resolveForUser("user-1")).thenReturn(List.of());
        assertTrue(service.resolveLivePermissions("user-1").isEmpty());
        assertFalse(service.resolveLivePermissions("user-1").contains("dashboard:view"));
    }

    private static BiRole adminRole() {
        BiRole role = new BiRole();
        role.setId("role-admin");
        role.setName("admin");
        return role;
    }
}
