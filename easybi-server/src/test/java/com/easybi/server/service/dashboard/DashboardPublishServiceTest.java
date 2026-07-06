package com.easybi.server.service.dashboard;

import com.easybi.common.exception.BizException;
import com.easybi.server.dto.PublishRequest;
import com.easybi.server.dto.PublishResponse;
import com.easybi.server.dto.VersionResponse;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.validation.security.PublishTokenHasher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardPublishServiceTest {

    @Mock
    DashboardSupport support;
    @Mock
    DashboardAccessPolicy dashboardAccessPolicy;
    @Mock
    DashboardVersionService versionService;
    @Mock
    BiDashboardMapper dashboardMapper;

    @InjectMocks
    DashboardPublishService publishService;

    @Test
    void publish_whenAlreadyPublished_rejects() {
        BiDashboard dashboard = publishedDashboard("dash-1");
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);

        BizException ex = assertThrows(BizException.class,
                () -> publishService.publish("dash-1", new PublishRequest(null)));
        assertEquals(400, ex.getCode());
        verify(versionService, never()).saveVersionSnapshot(any());
    }

    @Test
    void publish_setsTokenAndPublishedFlag() {
        BiDashboard dashboard = unpublishedDashboard("dash-1");
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);
        when(support.dashboardMapper()).thenReturn(dashboardMapper);

        PublishResponse response = publishService.publish("dash-1", new PublishRequest(null));

        assertEquals("dash-1", response.dashboardId());
        assertNotNull(response.publishToken());
        assertTrue(response.publishUrl().startsWith("/public/dashboard/"));
        assertEquals(1, dashboard.getIsPublished());
        assertTrue(PublishTokenHasher.isStoredHash(dashboard.getPublishToken()));
        verify(versionService).saveVersionSnapshot(dashboard);
        verify(dashboardMapper).updateById(dashboard);
        verify(support).notifyDashboardUpdated(dashboard, "publish");
    }

    @Test
    void unpublish_clearsPublishFields() {
        BiDashboard dashboard = publishedDashboard("dash-1");
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);
        when(support.dashboardMapper()).thenReturn(dashboardMapper);

        VersionResponse response = publishService.unpublish("dash-1");

        assertEquals("dash-1", response.id());
        assertEquals(0, dashboard.getIsPublished());
        assertEquals(null, dashboard.getPublishToken());
        verify(dashboardMapper).updateById(dashboard);
        verify(support).notifyDashboardUpdated(dashboard, "unpublish", LEGACY_PUBLISH_TOKEN);
    }

    @Test
    void unpublish_whenNotPublished_rejects() {
        BiDashboard dashboard = unpublishedDashboard("dash-1");
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);

        BizException ex = assertThrows(BizException.class, () -> publishService.unpublish("dash-1"));
        assertEquals(400, ex.getCode());
    }

    @Test
    void rotatePublishToken_whenNotPublished_rejects() {
        BiDashboard dashboard = unpublishedDashboard("dash-1");
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);

        BizException ex = assertThrows(BizException.class,
                () -> publishService.rotatePublishToken("dash-1", new PublishRequest(7)));
        assertEquals(400, ex.getCode());
    }

    @Test
    void rotatePublishToken_rotatesTokenWithoutChangingPublishedFlag() {
        BiDashboard dashboard = publishedDashboard("dash-1");
        String legacyPlain = "01234567890123456789012345678901";
        dashboard.setPublishToken(legacyPlain);
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);
        when(support.dashboardMapper()).thenReturn(dashboardMapper);

        PublishResponse response = publishService.rotatePublishToken("dash-1", new PublishRequest(7));

        assertEquals("dash-1", response.dashboardId());
        assertNotNull(response.publishToken());
        assertTrue(!legacyPlain.equals(response.publishToken()));
        assertEquals(1, dashboard.getIsPublished());
        ArgumentCaptor<BiDashboard> captor = ArgumentCaptor.forClass(BiDashboard.class);
        verify(dashboardMapper).updateById(captor.capture());
        assertTrue(PublishTokenHasher.isStoredHash(captor.getValue().getPublishToken()));
        assertNotNull(captor.getValue().getPublishTokenExpiresAt());
        verify(support).notifyDashboardUpdated(dashboard, "rotatePublishToken");
        verify(support).notifyDashboardUpdated(dashboard, "rotatePublishToken", legacyPlain);
        verify(versionService, never()).saveVersionSnapshot(any());
    }

    private static BiDashboard unpublishedDashboard(String id) {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId(id);
        dashboard.setIsPublished(0);
        dashboard.setVersion(1);
        return dashboard;
    }

    private static final String LEGACY_PUBLISH_TOKEN = "01234567890123456789012345678901";

    private static BiDashboard publishedDashboard(String id) {
        BiDashboard dashboard = unpublishedDashboard(id);
        dashboard.setIsPublished(1);
        dashboard.setPublishToken(LEGACY_PUBLISH_TOKEN);
        dashboard.setPublishUrl("/public/dashboard/" + LEGACY_PUBLISH_TOKEN);
        return dashboard;
    }
}
