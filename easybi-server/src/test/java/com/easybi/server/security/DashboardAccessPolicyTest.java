package com.easybi.server.security;

import com.easybi.server.entity.BiDashboard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardAccessPolicyTest {

    @Mock
    TenantGuard tenantGuard;
    @Mock
    PermissionChecker permissionChecker;
    @Mock
    ResourceAccessService resourceAccessService;

    DashboardAccessPolicy policy;

    @BeforeEach
    void setUp() {
        policy = new DashboardAccessPolicy(tenantGuard, permissionChecker, resourceAccessService);
    }

    @Test
    void requireView_managePermission_delegatesManageCheck() {
        BiDashboard dashboard = dashboard("d1", true);
        when(tenantGuard.requireDashboard("d1")).thenReturn(dashboard);
        when(permissionChecker.hasPermission("dashboard:manage")).thenReturn(true);

        BiDashboard result = policy.requireView("d1");

        assertSame(dashboard, result);
        verify(resourceAccessService).requireDashboardManage(dashboard);
    }

    @Test
    void requireView_viewerPermission_delegatesViewCheck() {
        BiDashboard dashboard = dashboard("d1", true);
        when(tenantGuard.requireDashboard("d1")).thenReturn(dashboard);
        when(permissionChecker.hasPermission("dashboard:manage")).thenReturn(false);

        policy.requireView("d1");

        verify(resourceAccessService).requireDashboardView(dashboard);
    }

    @Test
    void canList_managePermission_returnsTrueWithoutAcl() {
        when(permissionChecker.hasPermission("dashboard:manage")).thenReturn(true);
        assertTrue(policy.canList(dashboard("d1", false)));
    }

    private static BiDashboard dashboard(String id, boolean published) {
        BiDashboard d = new BiDashboard();
        d.setId(id);
        d.setIsPublished(published ? 1 : 0);
        return d;
    }
}
