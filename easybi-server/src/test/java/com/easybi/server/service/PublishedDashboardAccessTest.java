package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.validation.security.PublishTokenHasher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PublishedDashboardAccessTest {

    @Mock
    BiDashboardMapper dashboardMapper;

    @Mock
    PublishTokenFailureMonitor failureMonitor;

    @InjectMocks
    PublishedDashboardAccess publishedDashboardAccess;

    private static final String VALID_TOKEN = "01234567890123456789012345678901";

    @Test
    void requireByPublishToken_rejectsExpired() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("d1");
        dashboard.setIsPublished(1);
        dashboard.setPublishToken(PublishTokenHasher.hash(VALID_TOKEN));
        dashboard.setPublishTokenExpiresAt(LocalDateTime.now().minusHours(1));
        when(dashboardMapper.selectOne(any())).thenReturn(dashboard);

        BizException ex = assertThrows(BizException.class,
                () -> publishedDashboardAccess.requireByPublishToken(VALID_TOKEN, "127.0.0.1"));
        assertEquals(410, ex.getCode());
        verify(failureMonitor, never()).recordFailure(any(), any());
    }

    @Test
    void requireByPublishToken_resolvesHashedToken() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("d1");
        dashboard.setIsPublished(1);
        dashboard.setPublishToken(PublishTokenHasher.hash(VALID_TOKEN));
        when(dashboardMapper.selectOne(any())).thenReturn(dashboard);

        BiDashboard found = publishedDashboardAccess.requireByPublishToken(VALID_TOKEN, "127.0.0.1");

        assertEquals("d1", found.getId());
    }

    @Test
    void requireByPublishToken_legacyPlainStoredToken_fallbackLookup() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("d1");
        dashboard.setIsPublished(1);
        dashboard.setPublishToken(VALID_TOKEN);
        when(dashboardMapper.selectOne(any()))
                .thenReturn(null)
                .thenReturn(dashboard);

        BiDashboard found = publishedDashboardAccess.requireByPublishToken(VALID_TOKEN, "127.0.0.1");

        assertEquals("d1", found.getId());
    }
}
