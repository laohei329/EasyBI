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
import com.easybi.server.service.dashboard.DashboardVersionService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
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

    DashboardSupport support;
    DashboardVersionService versionService;

    private final ObjectMapper realMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        support = new DashboardSupport(
                dashboardMapper, chartMapper, versionMapper, objectMapper,
                chartConfigValidation, resourceAccessService, dashboardEventPublisher);
        versionService = new DashboardVersionService(
                support, dashboardAccessPolicy, queryCacheInvalidator);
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
        when(dashboardMapper.update(eq(d), any())).thenReturn(1);

        var res = versionService.rollback("d1", 1);
        assertEquals(3, res.version());
        verify(dashboardMapper).update(eq(d), any());
        verify(chartMapper).selectList(any());
        verify(queryCacheInvalidator).evictAfterDashboardMutation(org.mockito.ArgumentMatchers.<List<com.easybi.server.dto.ChartDto>>any());
    }

    @Test
    void rollback_versionConflict_returns409() throws Exception {
        when(objectMapper.readTree(org.mockito.ArgumentMatchers.anyString()))
                .thenAnswer(inv -> realMapper.readTree((String) inv.getArgument(0)));
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(2);
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(d);

        String snapshot = """
                {
                  "name":"Demo",
                  "layoutConfig":{"widgets":[{"id":"w1","type":"text","x":0,"y":0,"w":4,"h":2,"config":{"content":"hi"}}]},
                  "charts":[]
                }
                """;
        BiDashboardVersion ver = new BiDashboardVersion();
        ver.setVersion(1);
        ver.setSnapshot(snapshot);
        when(versionMapper.selectOne(any())).thenReturn(ver);
        when(dashboardMapper.update(eq(d), any())).thenReturn(0);

        BizException ex = assertThrows(BizException.class, () -> versionService.rollback("d1", 1));
        assertEquals(409, ex.getCode());
    }
}
