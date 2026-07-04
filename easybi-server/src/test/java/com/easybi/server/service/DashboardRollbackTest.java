package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiDashboardVersion;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.mapper.BiDashboardVersionMapper;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.easybi.server.security.UserContextService;
import com.easybi.server.realtime.DashboardEventPublisher;
import com.easybi.server.service.dashboard.DashboardSupport;
import com.easybi.server.service.dashboard.DashboardPublishService;
import com.easybi.server.service.dashboard.DashboardVersionService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardRollbackTest {

    @Mock
    BiDashboardMapper dashboardMapper;
    @Mock
    BiChartMapper chartMapper;
    @Mock
    ObjectMapper objectMapper;
    @Mock
    ChartConfigValidationService chartConfigValidation;
    @Mock
    BiDashboardVersionMapper versionMapper;
    @Mock
    ResourceAccessService resourceAccessService;
    @Mock
    PermissionChecker permissionChecker;
    @Mock
    UserContextService userContextService;
    @Mock
    DashboardEventPublisher dashboardEventPublisher;
    @Mock
    PublishedDashboardAccess publishedDashboardAccess;
    @Mock
    DashboardAccessPolicy dashboardAccessPolicy;
    @Mock
    QueryCacheInvalidator queryCacheInvalidator;
    @Mock
    DashboardPublishService publishService;

    DashboardSupport support;
    DashboardVersionService versionService;

    private final ObjectMapper realMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        support = new DashboardSupport(
                dashboardMapper, chartMapper, versionMapper, objectMapper,
                chartConfigValidation, resourceAccessService, userContextService, dashboardEventPublisher);
        versionService = new DashboardVersionService(
                support, dashboardAccessPolicy, queryCacheInvalidator, publishService);
    }

    @Test
    void rollback_missingVersion_returns404() {
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(2);
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(d);
        when(versionMapper.selectOne(any())).thenReturn(null);

        BizException ex = assertThrows(BizException.class, () -> versionService.rollback("d1", 99));
        assertEquals(404, ex.getCode());
    }

    @Test
    void rollback_invalidSnapshotMissingLayout_returns400() throws Exception {
        when(objectMapper.readTree(org.mockito.ArgumentMatchers.anyString()))
                .thenAnswer(inv -> realMapper.readTree((String) inv.getArgument(0)));
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(2);
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(d);

        BiDashboardVersion ver = new BiDashboardVersion();
        ver.setVersion(1);
        ver.setSnapshot("{\"charts\":[]}");
        when(versionMapper.selectOne(any())).thenReturn(ver);

        BizException ex = assertThrows(BizException.class, () -> versionService.rollback("d1", 1));
        assertEquals(400, ex.getCode());
    }

    @Test
    void rollback_success_incrementsVersion() throws Exception {
        when(objectMapper.readTree(org.mockito.ArgumentMatchers.anyString()))
                .thenAnswer(inv -> realMapper.readTree((String) inv.getArgument(0)));
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(2);
        d.setName("??");
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(d);

        String snapshot = """
                {
                  "name":"???",
                  "layoutConfig":{"widgets":[{"id":"w1","type":"text","x":0,"y":0,"w":4,"h":2,"config":{"content":"hi"}}]},
                  "charts":[]
                }
                """;
        BiDashboardVersion ver = new BiDashboardVersion();
        ver.setVersion(1);
        ver.setSnapshot(snapshot);
        when(versionMapper.selectOne(any())).thenReturn(ver);

        var res = versionService.rollback("d1", 1);
        assertEquals(3, res.version());
        verify(dashboardMapper).updateById(d);
        verify(chartMapper).delete(any());
    }

    @Test
    void rollback_anonymousPublishedUnsafe_rejectsBeforePersist() throws Exception {
        when(objectMapper.readTree(org.mockito.ArgumentMatchers.anyString()))
                .thenAnswer(inv -> realMapper.readTree((String) inv.getArgument(0)));
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(2);
        d.setIsPublished(1);
        d.setPublishConfig("{\"requireAuth\":false}");
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(d);

        String snapshot = """
                {
                  "name":"unsafe",
                  "layoutConfig":{"widgets":[{"id":"w1","type":"chart","refId":"c1","x":0,"y":0,"w":4,"h":4}]},
                  "charts":[{"id":"c1","widgetId":"w1","datasetId":"ds-1","chartType":"table","config":{"chartType":"table","rows":[],"columns":[],"measures":[]}}]
                }
                """;
        BiDashboardVersion ver = new BiDashboardVersion();
        ver.setVersion(1);
        ver.setSnapshot(snapshot);
        when(versionMapper.selectOne(any())).thenReturn(ver);
        doThrow(new BizException(400, "表格图表不支持匿名公开"))
                .when(publishService).requireAnonymousPublishSafeForCharts(any(), anyList());

        BizException ex = assertThrows(BizException.class, () -> versionService.rollback("d1", 1));
        assertEquals(400, ex.getCode());
        verify(publishService).requireAnonymousPublishSafeForCharts(any(), anyList());
        verify(dashboardMapper, org.mockito.Mockito.never()).updateById(org.mockito.ArgumentMatchers.any(BiDashboard.class));
    }
}
