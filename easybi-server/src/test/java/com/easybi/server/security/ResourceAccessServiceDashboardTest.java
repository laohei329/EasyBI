package com.easybi.server.security;

import com.easybi.common.constants.BuiltinRoles;
import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ResourceAccessServiceDashboardTest {

    @Mock
    BiResourcePermissionMapper permissionMapper;
    @Mock
    PermissionChecker permissionChecker;
    @Mock
    UserContextService userContextService;
    @Mock
    ResourceGuard resourceGuard;

    @InjectMocks
    ResourceAccessService resourceAccessService;

    @BeforeEach
    void managerWithoutAdminRole() {
        SecurityContextHolder.clearContext();
        EasyBiUserDetails manager = new EasyBiUserDetails(
                "user-m", "manager", "",
                List.of("manager"), List.of("role-custom-manager"),
                List.of("dashboard:manage"),
                true, null, false);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(manager, null, manager.getAuthorities()));
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void requireDashboardEdit_allowedWhenAclHasEdit() {
        BiDashboard dashboard = dashboard("d1");
        BiResourcePermission acl = new BiResourcePermission();
        acl.setSubjectType("role");
        acl.setSubjectId("role-custom-manager");
        acl.setPermission("edit");
        when(permissionMapper.selectList(any())).thenReturn(List.of(acl));

        resourceAccessService.requireDashboardEdit(dashboard);
        verify(permissionChecker, never()).requirePermission("dashboard:manage");
    }

    @Test
    void requireDashboardManage_deniedWhenAclHasEditOnly() {
        BiDashboard dashboard = dashboard("d1");
        BiResourcePermission acl = new BiResourcePermission();
        acl.setSubjectType("role");
        acl.setSubjectId("role-custom-manager");
        acl.setPermission("edit");
        when(permissionMapper.selectList(any())).thenReturn(List.of(acl));

        assertThrows(BizException.class, () -> resourceAccessService.requireDashboardManage(dashboard));
    }

    @Test
    void requireDashboardManage_deniedWhenAclConfiguredButNoMatch() {
        BiDashboard dashboard = dashboard("d1");
        BiResourcePermission acl = new BiResourcePermission();
        acl.setSubjectType("user");
        acl.setSubjectId("other-user");
        acl.setPermission("edit");
        when(permissionMapper.selectList(any())).thenReturn(List.of(acl));

        BizException ex = assertThrows(BizException.class,
                () -> resourceAccessService.requireDashboardManage(dashboard));
        assertEquals(403, ex.getCode());
        verify(permissionChecker, never()).requirePermission("dashboard:manage");
    }

    @Test
    void requireDashboardManage_allowedWhenAclEmptyAndGlobalManage() {
        BiDashboard dashboard = dashboard("d1");
        when(permissionMapper.selectList(any())).thenReturn(List.of());

        resourceAccessService.requireDashboardManage(dashboard);

        verify(permissionChecker).requirePermission("dashboard:manage");
    }

    @Test
    void requireDashboardManage_deniedByExplicitDeny() {
        BiDashboard dashboard = dashboard("d1");
        BiResourcePermission deny = new BiResourcePermission();
        deny.setSubjectType("role");
        deny.setSubjectId("role-custom-manager");
        deny.setPermission("deny");
        when(permissionMapper.selectList(any())).thenReturn(List.of(deny));

        assertThrows(BizException.class, () -> resourceAccessService.requireDashboardManage(dashboard));
    }

    @Test
    void canListManagePath_falseWhenDeny() {
        BiDashboard dashboard = dashboard("d1");
        BiResourcePermission deny = new BiResourcePermission();
        deny.setSubjectType("role");
        deny.setSubjectId("role-custom-manager");
        deny.setPermission("deny");
        when(permissionMapper.selectList(any())).thenReturn(List.of(deny));

        assertFalse(resourceAccessService.canDashboardManage(dashboard));
    }

    @Test
    void canListManagePath_trueForUnpublishedWhenAclEmpty() {
        BiDashboard dashboard = dashboard("d1");
        dashboard.setIsPublished(0);
        when(permissionMapper.selectList(any())).thenReturn(List.of());

        assertTrue(resourceAccessService.canDashboardManage(dashboard));
    }

    @Test
    void requireDashboardRead_fallsBackToManageForDraftWithGlobalManage() {
        BiDashboard dashboard = dashboard("d1");
        dashboard.setIsPublished(0);
        when(permissionMapper.selectList(any())).thenReturn(List.of());
        when(permissionChecker.hasPermission("dashboard:manage")).thenReturn(true);

        resourceAccessService.requireDashboardRead(dashboard);

        verify(permissionChecker).requirePermission("dashboard:manage");
    }

    @Test
    void adminBypassesDenyAcl() {
        EasyBiUserDetails admin = new EasyBiUserDetails(
                "user-admin", "admin", "",
                List.of("admin"), List.of(BuiltinRoles.ADMIN_ROLE_ID),
                List.of("dashboard:manage"),
                true, null, true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(admin, null, admin.getAuthorities()));

        resourceAccessService.requireDashboardManage(dashboard("d1"));
        verify(permissionChecker, never()).requirePermission("dashboard:manage");
    }

    @Test
    void requirePublishedDashboardView_deniedWhenAclConfiguredWithoutAllow() {
        BiDashboard dashboard = publishedDashboard("d1");
        BiResourcePermission acl = new BiResourcePermission();
        acl.setSubjectType("user");
        acl.setSubjectId("other-user");
        acl.setPermission("view");
        when(permissionMapper.selectList(any())).thenReturn(List.of(acl));

        BizException ex = assertThrows(BizException.class,
                () -> resourceAccessService.requirePublishedDashboardView(dashboard));
        assertEquals(403, ex.getCode());
    }

    @Test
    void requirePublishedDashboardView_allowedWhenNoAclConfigured() {
        BiDashboard dashboard = publishedDashboard("d1");
        when(permissionMapper.selectList(any())).thenReturn(List.of());

        resourceAccessService.requirePublishedDashboardView(dashboard);
    }

    @Test
    void requirePublishedDashboardView_allowedWhenAclHasView() {
        BiDashboard dashboard = publishedDashboard("d1");
        BiResourcePermission acl = new BiResourcePermission();
        acl.setSubjectType("role");
        acl.setSubjectId("role-custom-manager");
        acl.setPermission("view");
        when(permissionMapper.selectList(any())).thenReturn(List.of(acl));

        resourceAccessService.requirePublishedDashboardView(dashboard);
    }

    @Test
    void requireDashboardView_publicPublishedWithoutAcl_allowsGlobalView() {
        BiDashboard dashboard = publishedDashboard("d1");
        dashboard.setPermissionType("public");
        when(permissionMapper.selectList(any())).thenReturn(List.of());
        when(permissionChecker.hasPermission("dashboard:view")).thenReturn(true);

        resourceAccessService.requireDashboardView(dashboard);

        verify(permissionChecker).hasPermission("dashboard:view");
    }

    @Test
    void requireDashboardView_publicPublishedWithAcl_deniesWithoutAllow() {
        BiDashboard dashboard = publishedDashboard("d1");
        dashboard.setPermissionType("public");
        BiResourcePermission acl = new BiResourcePermission();
        acl.setSubjectType("user");
        acl.setSubjectId("other-user");
        acl.setPermission("view");
        when(permissionMapper.selectList(any())).thenReturn(List.of(acl));

        BizException ex = assertThrows(BizException.class,
                () -> resourceAccessService.requireDashboardView(dashboard));
        assertEquals(403, ex.getCode());
    }

    private static BiDashboard publishedDashboard(String id) {
        BiDashboard d = dashboard(id);
        d.setIsPublished(1);
        return d;
    }

    private static BiDashboard dashboard(String id) {
        BiDashboard d = new BiDashboard();
        d.setId(id);
        d.setIsPublished(1);
        d.setPermissionType("private");
        return d;
    }
}
