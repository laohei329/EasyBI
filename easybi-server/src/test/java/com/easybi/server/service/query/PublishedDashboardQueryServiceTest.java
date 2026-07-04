package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.ResourceAccessService;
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
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class PublishedDashboardQueryServiceTest {

    @Mock
    BiDashboardMapper dashboardMapper;
    @Mock
    ResourceAccessService resourceAccessService;
    @Mock
    DashboardQueryService dashboardQueryService;

    PublishedDashboardQueryService service;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        service = new PublishedDashboardQueryService(
                dashboardMapper, new ObjectMapper(), resourceAccessService, dashboardQueryService);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void requirePublishedMetadataAccess_anonymousPublic_delegatesAnonymousAcl() {
        BiDashboard dashboard = published(false);

        assertDoesNotThrow(() -> service.requirePublishedMetadataAccess(dashboard));

        verify(resourceAccessService).requireAnonymousPublishedAccess(dashboard);
    }

    @Test
    void requirePublishedMetadataAccess_anonymousPublic_deniedByAcl() {
        BiDashboard dashboard = published(false);
        doThrow(new BizException(403, "This dashboard requires authentication"))
                .when(resourceAccessService).requireAnonymousPublishedAccess(dashboard);

        assertThrows(BizException.class, () -> service.requirePublishedMetadataAccess(dashboard));
    }

    @Test
    void requirePublishedMetadataAccess_authenticatedPublic_delegatesPublishedViewAcl() {
        BiDashboard dashboard = published(false);
        authenticateViewer();

        assertDoesNotThrow(() -> service.requirePublishedMetadataAccess(dashboard));

        verify(resourceAccessService).requirePublishedDashboardView(dashboard);
    }

    @Test
    void requirePublishedMetadataAccess_requireAuth_delegatesPublishedViewAcl() {
        BiDashboard dashboard = published(true);
        authenticateViewer();

        assertDoesNotThrow(() -> service.requirePublishedMetadataAccess(dashboard));

        verify(resourceAccessService).requirePublishedDashboardView(dashboard);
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

    private static BiDashboard published(boolean requireAuth) {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-1");
        dashboard.setIsPublished(1);
        dashboard.setPublishConfig("{\"requireAuth\":" + requireAuth + "}");
        return dashboard;
    }
}
