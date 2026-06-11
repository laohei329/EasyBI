package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import com.easybi.server.dto.ChartDto;
import com.easybi.server.dto.DashboardSaveRequest;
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
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardCrudSaveTest {

    @Mock
    BiDashboardMapper dashboardMapper;
    @Mock
    BiChartMapper chartMapper;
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
    QueryCacheInvalidator queryCacheInvalidator;
    @Mock
    DashboardAccessPolicy dashboardAccessPolicy;

    DashboardSupport support;
    DashboardCrudService crudService;
    ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        support = new DashboardSupport(
                dashboardMapper, chartMapper, versionMapper, objectMapper,
                chartConfigValidation, resourceAccessService, userContextService, dashboardEventPublisher);
        crudService = new DashboardCrudService(
                support, dashboardAccessPolicy, permissionChecker, userContextService,
                categoryService, publishedDashboardAccess, queryCacheInvalidator);
    }

    @Test
    void save_success_evictsTenantQueryCache() throws Exception {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("d1");
        dashboard.setVersion(1);
        dashboard.setTenantId("tenant-a");
        dashboard.setLayoutConfig("{\"widgets\":[]}");
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(dashboard);
        when(dashboardMapper.update(any(), any())).thenReturn(1);
        when(chartMapper.selectList(any())).thenReturn(List.of());

        var layout = objectMapper.readTree("""
                {"widgets":[{"id":"w1","type":"chart","x":0,"y":0,"w":6,"h":8,"refId":"c1"}]}
                """);
        var chartConfig = objectMapper.readTree("""
                {"chartType":"bar","dimensions":[{"field_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum","alias":"amount"}]}
                """);
        var charts = List.of(new ChartDto("c1", "w1", "ds-1", "bar", "Sales", chartConfig));
        when(chartConfigValidation.validateAndGetAllowed(eq("ds-1"), eq("bar"), any()))
                .thenReturn(Set.of("region", "amount"));

        var request = new DashboardSaveRequest(1, "Demo", null, null, layout, null, charts);
        crudService.save("d1", request);

        verify(queryCacheInvalidator).evictAfterDashboardMutation(eq("tenant-a"), eq(charts));
    }

    @Test
    void save_versionConflict_returns409() throws Exception {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("d1");
        dashboard.setVersion(2);
        dashboard.setTenantId("tenant-a");
        dashboard.setLayoutConfig("{\"widgets\":[]}");
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(dashboard);

        var layout = objectMapper.readTree("{\"widgets\":[]}");
        var request = new DashboardSaveRequest(1, "Demo", null, null, layout, null, List.of());

        BizException ex = assertThrows(BizException.class, () -> crudService.save("d1", request));
        assertEquals(409, ex.getCode());
    }
}
