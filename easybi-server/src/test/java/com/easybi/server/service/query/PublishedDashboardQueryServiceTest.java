package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.security.ResourceAccessService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PublishedDashboardQueryServiceTest {

    @Mock
    BiDashboardMapper dashboardMapper;
    @Mock
    ResourceAccessService resourceAccessService;
    @Mock
    DashboardQueryService dashboardQueryService;

    ObjectMapper objectMapper = new ObjectMapper();
    PublishedDashboardQueryService service;

    @BeforeEach
    void setUp() {
        service = new PublishedDashboardQueryService(
                dashboardMapper, objectMapper, resourceAccessService, dashboardQueryService);
    }

    @Test
    void parseRequireAuth_defaultsTrueWhenMissing() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setPublishConfig(null);
        assertTrue(service.parseRequireAuth(dashboard));
    }

    @Test
    void parseRequireAuth_readsFalseFromJson() throws Exception {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setPublishConfig(objectMapper.writeValueAsString(java.util.Map.of("requireAuth", false)));
        assertFalse(service.parseRequireAuth(dashboard));
    }

    @Test
    void queryDashboardPublic_rejectsWhenRequireAuthEnabled() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("d1");
        dashboard.setIsPublished(1);
        dashboard.setPublishConfig("{\"requireAuth\":true}");
        when(dashboardMapper.selectOne(any())).thenReturn(dashboard);

        BizException ex = assertThrows(BizException.class, () ->
                service.queryDashboardPublic("d1", null, null, null));
        assertEquals(403, ex.getCode());
        verify(dashboardQueryService, never()).executeBatch(
                any(), any(), any(), any(), any(), any(), any(Boolean.class), any());
    }

    @Test
    void queryDashboardPublic_delegatesWhenAnonymousAllowed() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("d1");
        dashboard.setTenantId("tenant-a");
        dashboard.setIsPublished(1);
        dashboard.setPublishConfig("{\"requireAuth\":false}");
        when(dashboardMapper.selectOne(any())).thenReturn(dashboard);
        when(dashboardQueryService.executeBatch(
                any(), any(), any(), any(), any(), any(), eq(true), eq("tenant-a")))
                .thenReturn(List.of(ChartQueryResult.success("c1", List.of(), List.of(), 1, false)));

        List<ChartQueryResult> results = service.queryDashboardPublic("d1", null, null, null);
        assertEquals(1, results.size());
    }
}
