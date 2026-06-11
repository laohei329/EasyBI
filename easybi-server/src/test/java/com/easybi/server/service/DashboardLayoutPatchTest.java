package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import com.easybi.server.dto.DashboardLayoutPatchRequest;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.mapper.BiDashboardVersionMapper;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.UserContextService;
import com.easybi.server.realtime.DashboardEventPublisher;
import com.easybi.server.service.dashboard.DashboardCrudService;
import com.easybi.server.service.dashboard.DashboardSupport;
import com.fasterxml.jackson.databind.ObjectMapper;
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
class DashboardLayoutPatchTest {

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
    CategoryService categoryService;
    @Mock
    com.easybi.server.service.query.QueryCacheInvalidator queryCacheInvalidator;
    @Mock
    DashboardAccessPolicy dashboardAccessPolicy;

    DashboardSupport support;
    DashboardCrudService crudService;

    @org.junit.jupiter.api.BeforeEach
    void setUp() {
        support = new DashboardSupport(
                dashboardMapper, chartMapper, versionMapper, objectMapper,
                chartConfigValidation, resourceAccessService, userContextService, dashboardEventPublisher);
        crudService = new DashboardCrudService(
                support, dashboardAccessPolicy, permissionChecker, userContextService,
                categoryService, publishedDashboardAccess, queryCacheInvalidator);
    }

    @Test
    void patchLayout_rejectsWebWidgetWithLocalhostUrl() throws Exception {
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(1);
        d.setTenantId("default");
        d.setLayoutConfig("{\"widgets\":[]}");
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(d);

        var layout = new ObjectMapper().readTree("""
                {"widgets":[{"id":"w1","type":"web","x":0,"y":0,"w":8,"h":8,
                 "config":{"url":"http://127.0.0.1/internal"}}]}
                """);
        BizException ex = assertThrows(BizException.class,
                () -> crudService.patchLayout("d1", new DashboardLayoutPatchRequest(1, layout)));
        assertEquals(400, ex.getCode());
    }

    @Test
    void patchLayout_rejectsImageWidgetWithInternalUrl() throws Exception {
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(1);
        d.setTenantId("default");
        d.setLayoutConfig("{\"widgets\":[]}");
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(d);

        var layout = new ObjectMapper().readTree("""
                {"widgets":[{"id":"w1","type":"image","x":0,"y":0,"w":4,"h":4,
                 "config":{"url":"http://localhost/logo.png"}}]}
                """);
        BizException ex = assertThrows(BizException.class,
                () -> crudService.patchLayout("d1", new DashboardLayoutPatchRequest(1, layout)));
        assertEquals(400, ex.getCode());
    }

    @Test
    void patchLayout_versionConflict_returns409() throws Exception {
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(2);
        d.setTenantId("default");
        d.setLayoutConfig("{}");
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(d);

        var layout = new ObjectMapper().readTree("{\"widgets\":[]}");
        var req = new DashboardLayoutPatchRequest(1, layout);
        BizException ex = assertThrows(BizException.class, () -> crudService.patchLayout("d1", req));
        assertEquals(409, ex.getCode());
    }

    @Test
    void patchLayout_success_incrementsVersion() throws Exception {
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(1);
        d.setTenantId("default");
        d.setLayoutConfig("{\"widgets\":[]}");
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(d);
        when(dashboardMapper.update(any(), any())).thenReturn(1);

        var layout = new ObjectMapper().readTree("""
                {"widgets":[{"id":"w1","type":"chart","x":1,"y":0,"w":6,"h":8,"refId":"c1"}]}
                """);
        var res = crudService.patchLayout("d1", new DashboardLayoutPatchRequest(1, layout));
        assertEquals(2, res.version());
        verify(dashboardMapper).update(any(), any());
        verify(queryCacheInvalidator).evictAfterDashboardMutation(
                eq("default"), org.mockito.ArgumentMatchers.<List<com.easybi.server.dto.ChartDto>>any());
    }
}
