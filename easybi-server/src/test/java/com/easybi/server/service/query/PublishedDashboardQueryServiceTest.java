package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.server.dto.DashboardQueryRequest;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.DashboardAccessPolicy;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PublishedDashboardQueryServiceTest {

    @Mock
    DashboardAccessPolicy dashboardAccessPolicy;
    @Mock
    DashboardQueryService dashboardQueryService;

    PublishedDashboardQueryService service;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        service = new PublishedDashboardQueryService(
                new ObjectMapper(), dashboardAccessPolicy, dashboardQueryService);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void queryPublishedDashboard_unauthenticated_throws401() {
        BiDashboard dashboard = published();

        BizException ex = assertThrows(BizException.class,
                () -> service.queryPublishedDashboard(dashboard, new DashboardQueryRequest(
                        null, null, null, null, null, null, null, null)));
        assertEquals(401, ex.getCode());
    }

    @Test
    void queryPublishedDashboard_authenticated_delegatesQuery() {
        BiDashboard dashboard = published();
        dashboard.setLayoutConfig("{}");
        authenticateViewer();
        when(dashboardQueryService.queryDashboardWithLayout(eq("dash-1"), any(), any()))
                .thenReturn(List.of());

        assertDoesNotThrow(() -> service.queryPublishedDashboard(dashboard, new DashboardQueryRequest(
                null, null, null, null, null, null, null, null)));

        verify(dashboardAccessPolicy).requirePublishedView(dashboard);
        verify(dashboardQueryService).queryDashboardWithLayout(eq("dash-1"), any(), any());
    }

    @Test
    void queryPublishedDashboard_dashboardDeny_propagatesFromPublishedView() {
        BiDashboard dashboard = published();
        dashboard.setLayoutConfig("{}");
        authenticateViewer();
        org.mockito.Mockito.doThrow(new BizException(403, "Access denied by resource ACL"))
                .when(dashboardAccessPolicy).requirePublishedView(dashboard);

        BizException ex = assertThrows(BizException.class,
                () -> service.queryPublishedDashboard(dashboard, new DashboardQueryRequest(
                        null, null, null, null, null, null, null, null)));
        assertEquals(403, ex.getCode());
        verify(dashboardQueryService, org.mockito.Mockito.never())
                .queryDashboardWithLayout(any(), any(), any());
    }

    @Test
    void requirePublishedMetadataAccess_unauthenticated_throws401() {
        BiDashboard dashboard = published();

        BizException ex = assertThrows(BizException.class,
                () -> service.requirePublishedMetadataAccess(dashboard));
        assertEquals(401, ex.getCode());
    }

    @Test
    void requirePublishedMetadataAccess_authenticated_delegatesDashboardViewAcl() {
        BiDashboard dashboard = published();
        authenticateViewer();

        assertDoesNotThrow(() -> service.requirePublishedMetadataAccess(dashboard));

        verify(dashboardAccessPolicy).requirePublishedView(dashboard);
    }

    private static void authenticateViewer() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "viewer", "",
                List.of("viewer"), List.of("role-viewer"),
                List.of("dashboard:view"),
                true, null, false);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    private static BiDashboard published() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-1");
        dashboard.setIsPublished(1);
        return dashboard;
    }
}
