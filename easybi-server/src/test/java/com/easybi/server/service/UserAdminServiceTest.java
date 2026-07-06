package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.constants.BuiltinRoles;
import com.easybi.common.exception.BizException;
import com.easybi.server.dto.UserCreateRequest;
import com.easybi.server.dto.UserUpdateRequest;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.mapper.BiUserRoleMapper;
import com.easybi.server.mapper.UserRoleAssignment;
import com.easybi.server.security.AdminGuardService;
import com.easybi.server.security.UserContextService;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserAdminServiceTest {

    @Mock
    BiUserMapper userMapper;
    @Mock
    BiRoleMapper roleMapper;
    @Mock
    BiUserRoleMapper userRoleMapper;
    @Mock
    UserContextService userContextService;
    @Mock
    PasswordEncoder passwordEncoder;
    @Mock
    AdminGuardService adminGuardService;
    @Mock
    com.easybi.server.service.query.QueryCacheInvalidator queryCacheInvalidator;
    @Mock
    RefreshTokenService refreshTokenService;
    @Mock
    com.easybi.server.security.ActiveAccessTokenService activeAccessTokenService;

    @InjectMocks
    UserAdminService userAdminService;

    @Test
    void disableInvokesAdminGuard() {
        BiUser user = new BiUser();
        user.setId("user-admin");
        user.setUsername("admin");
        user.setStatus("active");
        when(userMapper.selectById("user-admin")).thenReturn(user);
        when(userContextService.currentUserId()).thenReturn("other-user");

        userAdminService.disable("user-admin");

        verify(adminGuardService).ensureNotLastActiveAdmin("user-admin");
        verify(userMapper).updateById(user);
        verify(refreshTokenService).revokeAllForUser("user-admin");
        verify(activeAccessTokenService).invalidateUser("user-admin");
        assertEquals("disabled", user.getStatus());
    }

    @Test
    void updatePasswordRevokesSessions() {
        BiUser user = activeUser("user-2");
        user.setUsername("bob");
        when(userMapper.selectById("user-2")).thenReturn(user);
        when(userContextService.currentUserId()).thenReturn("other-user");
        when(roleMapper.findByUserId("user-2")).thenReturn(List.of());

        userAdminService.update("user-2", new UserUpdateRequest(null, null, "new-secret-1", null));

        verify(refreshTokenService).revokeAllForUser("user-2");
        verify(activeAccessTokenService).invalidateUser("user-2");
        verify(queryCacheInvalidator).evictByUser("user-2");
    }

    @Test
    void createInvokesAdminRoleGuard() {
        when(userMapper.selectOne(any(LambdaQueryWrapper.class))).thenReturn(null);
        when(userContextService.currentUserId()).thenReturn("caller-1");
        when(passwordEncoder.encode(any())).thenReturn("hash");

        BiRole viewer = new BiRole();
        viewer.setId(BuiltinRoles.VIEWER_ROLE_ID);
        when(roleMapper.selectById(BuiltinRoles.VIEWER_ROLE_ID)).thenReturn(viewer);
        when(roleMapper.findByUserId(any())).thenReturn(List.of(viewer));

        userAdminService.create(new UserCreateRequest(
                "newuser", "secret-password-1", null, List.of(BuiltinRoles.VIEWER_ROLE_ID)));

        verify(adminGuardService).ensureCallerCanAssignAdminRole(any(), eq("caller-1"));
    }

    @Test
    void createRejectsSeedPassword() {
        when(userMapper.selectOne(any(LambdaQueryWrapper.class))).thenReturn(null);
        when(passwordEncoder.matches(eq("admin123"), any())).thenReturn(true);

        BizException ex = assertThrows(BizException.class, () ->
                userAdminService.create(new UserCreateRequest(
                        "newuser", "admin123", null, List.of(BuiltinRoles.VIEWER_ROLE_ID))));
        assertEquals(400, ex.getCode());
    }

    @Test
    void updateRolesInvokesAdminGuard() {
        BiUser user = new BiUser();
        user.setId("user-2");
        user.setUsername("bob");
        user.setStatus("active");
        when(userMapper.selectById("user-2")).thenReturn(user);
        when(userContextService.currentUserId()).thenReturn("other-user");

        BiRole viewer = new BiRole();
        viewer.setId(BuiltinRoles.VIEWER_ROLE_ID);
        when(roleMapper.selectById(BuiltinRoles.VIEWER_ROLE_ID)).thenReturn(viewer);
        when(roleMapper.findByUserId("user-2")).thenReturn(List.of(viewer));

        userAdminService.update("user-2", new UserUpdateRequest(null, null, null, List.of(BuiltinRoles.VIEWER_ROLE_ID)));

        verify(adminGuardService).ensureAdminRoleRetained(eq("user-2"), any());
    }

    @Test
    void listLoadsRolesInBatch() {
        BiUser alice = activeUser("user-1");
        alice.setUsername("alice");
        alice.setDisplayName("Alice");
        BiUser bob = activeUser("user-2");
        bob.setUsername("bob");
        bob.setDisplayName("Bob");

        BiRole viewer = new BiRole();
        viewer.setId(BuiltinRoles.VIEWER_ROLE_ID);
        viewer.setName("viewer");

        when(userMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(alice, bob));
        UserRoleAssignment a1 = new UserRoleAssignment();
        a1.setUserId("user-1");
        a1.setRoleId(BuiltinRoles.VIEWER_ROLE_ID);
        UserRoleAssignment a2 = new UserRoleAssignment();
        a2.setUserId("user-2");
        a2.setRoleId(BuiltinRoles.VIEWER_ROLE_ID);
        when(userRoleMapper.findAssignmentsByUserIds(List.of("user-1", "user-2")))
                .thenReturn(List.of(a1, a2));
        when(roleMapper.selectBatchIds(any())).thenReturn(List.of(viewer));

        var responses = userAdminService.list();

        assertEquals(2, responses.size());
        assertEquals(List.of(BuiltinRoles.VIEWER_ROLE_ID), responses.get(0).roleIds());
        assertEquals(List.of("viewer"), responses.get(0).roleNames());
        verify(userRoleMapper).findAssignmentsByUserIds(List.of("user-1", "user-2"));
    }

    @Test
    void forbidSelfDisable() {
        when(userMapper.selectById("self")).thenReturn(activeUser("self"));
        when(userContextService.currentUserId()).thenReturn("self");

        assertThrows(BizException.class, () -> userAdminService.disable("self"));
    }

    private static BiUser activeUser(String id) {
        BiUser user = new BiUser();
        user.setId(id);
        user.setUsername(id);
        user.setStatus("active");
        return user;
    }
}
