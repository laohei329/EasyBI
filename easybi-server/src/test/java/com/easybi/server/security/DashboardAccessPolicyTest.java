package com.easybi.server.security;

import com.easybi.server.entity.BiDashboard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardAccessPolicyTest {

    @Mock
    ResourceGuard resourceGuard;
    @Mock
    ResourceAccessService resourceAccessService;

    DashboardAccessPolicy policy;

    @BeforeEach
    void setUp() {
        policy = new DashboardAccessPolicy(resourceGuard, resourceAccessService);
    }

    @Test
    void requireView_delegatesReadCheck() {
        BiDashboard dashboard = dashboard("d1", true);
        when(resourceGuard.requireDashboard("d1")).thenReturn(dashboard);

        BiDashboard result = policy.requireView("d1");

        assertSame(dashboard, result);
        verify(resourceAccessService).requireDashboardRead(dashboard);
    }

    @Test
    void requireView_viewerPermission_delegatesReadCheck() {
        BiDashboard dashboard = dashboard("d1", true);
        when(resourceGuard.requireDashboard("d1")).thenReturn(dashboard);

        policy.requireView("d1");

        verify(resourceAccessService).requireDashboardRead(dashboard);
    }

    @Test
    void canList_trueWhenViewAclAllows() {
        BiDashboard dashboard = dashboard("d1", true);
        when(resourceAccessService.canDashboardView(dashboard)).thenReturn(true);

        assertTrue(policy.canList(dashboard));
    }

    @Test
    void canList_trueWhenManageAclAllows() {
        BiDashboard dashboard = dashboard("d1", false);
        when(resourceAccessService.canDashboardView(dashboard)).thenReturn(false);
        when(resourceAccessService.canDashboardManage(dashboard)).thenReturn(true);

        assertTrue(policy.canList(dashboard));
    }

    @Test
    void canList_falseWhenNeitherAclAllows() {
        BiDashboard dashboard = dashboard("d1", false);
        when(resourceAccessService.canDashboardView(dashboard)).thenReturn(false);
        when(resourceAccessService.canDashboardManage(dashboard)).thenReturn(false);

        assertFalse(policy.canList(dashboard));
    }

    private static BiDashboard dashboard(String id, boolean published) {
        BiDashboard d = new BiDashboard();
        d.setId(id);
        d.setIsPublished(published ? 1 : 0);
        return d;
    }
}
