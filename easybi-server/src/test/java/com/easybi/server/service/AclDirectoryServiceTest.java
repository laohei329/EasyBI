package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.constants.Permissions;
import com.easybi.common.exception.BizException;
import com.easybi.server.dto.AclSubjectsResponse;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.AclManageAuthorization;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.UserContextService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AclDirectoryServiceTest {

    @Mock
    BiUserMapper userMapper;
    @Mock
    BiRoleMapper roleMapper;
    @Mock
    BiResourcePermissionMapper permissionMapper;
    @Mock
    PermissionChecker permissionChecker;
    @Mock
    ResourceAccessService resourceAccessService;
    @Mock
    AclManageAuthorization aclManageAuthorization;
    @Mock
    UserContextService userContextService;

    @InjectMocks
    AclDirectoryService aclDirectoryService;

    @Test
    void requireListSubjectsAccess_withoutResourceId_requiresGlobalManage() {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requireAnyPermission(
                        Permissions.DASHBOARD_MANAGE,
                        Permissions.DATASET_MANAGE,
                        Permissions.DATASOURCE_MANAGE);

        assertThrows(BizException.class, () -> aclDirectoryService.requireListSubjectsAccess(null, null));
    }

    @Test
    void requireListSubjectsAccess_scoped_requiresResourceManage() {
        doThrow(new BizException(403, "Forbidden"))
                .when(aclManageAuthorization).requireResourceManage("dashboard", "d1");

        assertThrows(BizException.class,
                () -> aclDirectoryService.requireListSubjectsAccess("dashboard", "d1"));
    }

    @Test
    void listSubjects_scoped_resourceOnlyManage_narrowsUsersAndRoles() {
        BiResourcePermission userPerm = new BiResourcePermission();
        userPerm.setSubjectType("user");
        userPerm.setSubjectId("u-on-acl");
        BiResourcePermission rolePerm = new BiResourcePermission();
        rolePerm.setSubjectType("role");
        rolePerm.setSubjectId("role-on-acl");

        BiUser aclUser = new BiUser();
        aclUser.setId("u-on-acl");
        aclUser.setUsername("bob");
        aclUser.setStatus("active");

        BiRole aclRole = new BiRole();
        aclRole.setId("role-on-acl");
        aclRole.setName("acl-role");

        BiRole callerRole = new BiRole();
        callerRole.setId("role-caller");
        callerRole.setName("caller-role");

        when(permissionMapper.selectList(any(LambdaQueryWrapper.class)))
                .thenReturn(List.of(userPerm))
                .thenReturn(List.of(rolePerm));
        when(userMapper.selectById("u-on-acl")).thenReturn(aclUser);
        when(roleMapper.selectById("role-on-acl")).thenReturn(aclRole);
        when(roleMapper.selectById("role-caller")).thenReturn(callerRole);
        when(resourceAccessService.isCallerAdmin()).thenReturn(false);
        when(permissionChecker.hasPermission("dashboard:manage")).thenReturn(false);
        when(userContextService.requireAuthenticatedUser()).thenReturn(
                new EasyBiUserDetails("u1", "owner", "", List.of(), List.of("role-caller"),
                        List.of("dashboard:view"), false, null, true));

        AclSubjectsResponse response = aclDirectoryService.listSubjects("dashboard", "d1");

        assertEquals(1, response.users().size());
        assertEquals("u-on-acl", response.users().get(0).subjectId());
        assertEquals(2, response.roles().size());
        assertTrue(response.roles().stream().anyMatch(r -> "role-on-acl".equals(r.subjectId())));
        assertTrue(response.roles().stream().anyMatch(r -> "role-caller".equals(r.subjectId())));
        verify(userMapper, never()).selectList(any(LambdaQueryWrapper.class));
        verify(roleMapper, never()).selectList(any(LambdaQueryWrapper.class));
    }

    @Test
    void listSubjects_scoped_globalManage_returnsAll() {
        BiUser u1 = new BiUser();
        u1.setId("u1");
        u1.setUsername("alice");
        u1.setStatus("active");
        BiRole r1 = new BiRole();
        r1.setId("r1");
        r1.setName("viewer");

        when(resourceAccessService.isCallerAdmin()).thenReturn(false);
        when(permissionChecker.hasPermission("dashboard:manage")).thenReturn(true);
        when(userMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(u1));
        when(roleMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(r1));

        AclSubjectsResponse response = aclDirectoryService.listSubjects("dashboard", "d1");

        assertEquals(1, response.users().size());
        assertEquals(1, response.roles().size());
    }
}
