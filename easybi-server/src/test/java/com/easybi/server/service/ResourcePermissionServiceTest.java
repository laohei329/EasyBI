package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import com.easybi.server.dto.ResourcePermissionRequest;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.entity.BiRole;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserRoleMapper;
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.ResourceGuard;
import com.easybi.server.security.UserContextService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ResourcePermissionServiceTest {

    @Mock
    BiResourcePermissionMapper permissionMapper;
    @Mock
    UserContextService userContextService;
    @Mock
    ResourceGuard resourceGuard;
    @Mock
    ResourceAccessService resourceAccessService;
    @Mock
    BiUserMapper userMapper;
    @Mock
    BiRoleMapper roleMapper;
    @Mock
    BiUserRoleMapper userRoleMapper;
    @Mock
    QueryCacheInvalidator queryCacheInvalidator;

    @InjectMocks
    ResourcePermissionService permissionService;

    @BeforeEach
    void stubDashboard() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("d1");
        when(resourceGuard.requireDashboard("d1")).thenReturn(dashboard);
    }

    @Test
    void requirePermission_notFound() {
        when(permissionMapper.selectOne(any())).thenReturn(null);
        BizException ex = assertThrows(BizException.class, () -> permissionService.requirePermission("p1"));
        assertEquals(404, ex.getCode());
    }

    @Test
    void revoke_deletesPermissionWhenCallerCanManageResource() {
        BiResourcePermission perm = new BiResourcePermission();
        perm.setId("p1");
        perm.setResourceType("dashboard");
        perm.setResourceId("d1");
        perm.setSubjectType("user");
        perm.setSubjectId("user-9");
        when(permissionMapper.selectOne(any())).thenReturn(perm);

        permissionService.revoke("p1");

        verify(resourceAccessService).requireDashboardManage(any(BiDashboard.class));
        verify(permissionMapper).deleteById("p1");
        verify(queryCacheInvalidator).evictByUser("user-9");
    }

    @Test
    void grant_forbiddenWhenCallerCannotManageResource() {
        doThrow(new BizException(403, "Access denied by resource ACL"))
                .when(resourceAccessService).requireDashboardManage(any(BiDashboard.class));
        BiRole role = new BiRole();
        role.setId("role-viewer");
        when(roleMapper.selectById("role-viewer")).thenReturn(role);

        ResourcePermissionRequest request = new ResourcePermissionRequest(
                "dashboard", "d1", "role", "role-viewer", "view");

        assertThrows(BizException.class, () -> permissionService.grant(request));
        verify(permissionMapper, never()).insert(org.mockito.ArgumentMatchers.<BiResourcePermission>any());
    }

    @Test
    void grant_forbiddenSelfGrant() {
        when(resourceAccessService.isCallerAdmin()).thenReturn(false);
        EasyBiUserDetails caller = org.mockito.Mockito.mock(EasyBiUserDetails.class);
        when(caller.getUserId()).thenReturn("u1");
        when(userContextService.requireAuthenticatedUser()).thenReturn(caller);
        com.easybi.server.entity.BiUser user = new com.easybi.server.entity.BiUser();
        user.setId("u1");
        when(userMapper.selectById("u1")).thenReturn(user);

        ResourcePermissionRequest request = new ResourcePermissionRequest(
                "dashboard", "d1", "user", "u1", "view");

        BizException ex = assertThrows(BizException.class, () -> permissionService.grant(request));
        assertEquals(403, ex.getCode());
        verify(permissionMapper, never()).insert(org.mockito.ArgumentMatchers.<BiResourcePermission>any());
    }

    @Test
    void grant_forbiddenEscalationAboveCallerLevel() {
        when(resourceAccessService.isCallerAdmin()).thenReturn(false);
        EasyBiUserDetails caller = org.mockito.Mockito.mock(EasyBiUserDetails.class);
        when(caller.getUserId()).thenReturn("u1");
        when(caller.getRoleIds()).thenReturn(java.util.List.of());
        when(userContextService.requireAuthenticatedUser()).thenReturn(caller);
        when(resourceAccessService.callerEffectiveAclLevel("dashboard", "d1")).thenReturn("edit");
        BiRole role = new BiRole();
        role.setId("role-viewer");
        when(roleMapper.selectById("role-viewer")).thenReturn(role);

        ResourcePermissionRequest request = new ResourcePermissionRequest(
                "dashboard", "d1", "role", "role-viewer", "manage");

        BizException ex = assertThrows(BizException.class, () -> permissionService.grant(request));
        assertEquals(403, ex.getCode());
        verify(permissionMapper, never()).insert(org.mockito.ArgumentMatchers.<BiResourcePermission>any());
    }

    @Test
    void grant_updatesExistingPermissionForSameSubject() {
        when(resourceAccessService.isCallerAdmin()).thenReturn(true);
        BiRole role = new BiRole();
        role.setId("role-viewer");
        when(roleMapper.selectById("role-viewer")).thenReturn(role);

        BiResourcePermission existing = new BiResourcePermission();
        existing.setId("perm-1");
        existing.setResourceType("dashboard");
        existing.setResourceId("d1");
        existing.setSubjectType("role");
        existing.setSubjectId("role-viewer");
        existing.setPermission("view");
        when(permissionMapper.selectOne(any())).thenReturn(existing);

        ResourcePermissionRequest request = new ResourcePermissionRequest(
                "dashboard", "d1", "role", "role-viewer", "edit");

        var response = permissionService.grant(request);

        assertEquals("perm-1", response.id());
        assertEquals("edit", response.permission());
        verify(permissionMapper).updateById(existing);
        verify(permissionMapper, never()).insert(org.mockito.ArgumentMatchers.<BiResourcePermission>any());
    }
}
