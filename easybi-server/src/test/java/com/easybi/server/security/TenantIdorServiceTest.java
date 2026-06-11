package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.mapper.BiDataSourceMapper;
import com.easybi.server.mapper.BiDatasetMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/**
 * P4-103：跨租户 IDOR — TenantGuard 隔离断言（mapper 返回 null 模拟他租户资源）。
 */
@ExtendWith(MockitoExtension.class)
class TenantIdorServiceTest {

    private static final String TENANT_A = "tenant-a";

    @Mock
    BiDataSourceMapper dataSourceMapper;
    @Mock
    BiDatasetMapper datasetMapper;
    @Mock
    BiDashboardMapper dashboardMapper;
    @Mock
    UserContextService userContextService;

    @InjectMocks
    TenantGuard tenantGuard;

    @Test
    void datasetOtherTenant_returns404() {
        when(userContextService.currentTenantId()).thenReturn(TENANT_A);
        when(datasetMapper.selectOne(any())).thenReturn(null);
        BizException ex = assertThrows(BizException.class, () -> tenantGuard.requireDataset("ds-other"));
        assertEquals(404, ex.getCode());
    }

    @Test
    void dashboardOtherTenant_returns404() {
        when(userContextService.currentTenantId()).thenReturn(TENANT_A);
        when(dashboardMapper.selectOne(any())).thenReturn(null);
        BizException ex = assertThrows(BizException.class, () -> tenantGuard.requireDashboard("dash-other"));
        assertEquals(404, ex.getCode());
    }

    @Test
    void dataSourceOtherTenant_returns404() {
        when(dataSourceMapper.selectOne(any())).thenReturn(null);
        BizException ex = assertThrows(BizException.class,
                () -> tenantGuard.requireDataSource("src-other", TENANT_A));
        assertEquals(404, ex.getCode());
    }

    @Test
    void chartDashboardCrossTenant_returns404() {
        when(userContextService.currentTenantId()).thenReturn(TENANT_A);
        BiChart chart = new BiChart();
        chart.setId("chart-1");
        chart.setDashboardId("dash-b");
        when(dashboardMapper.selectOne(any())).thenReturn(null);
        BizException ex = assertThrows(BizException.class, () -> tenantGuard.requireChartDashboard(chart));
        assertEquals(404, ex.getCode());
    }

    @Test
    void chartDashboardSameTenant_ok() {
        when(userContextService.currentTenantId()).thenReturn(TENANT_A);
        BiChart chart = new BiChart();
        chart.setId("chart-1");
        chart.setDashboardId("dash-a");
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-a");
        dashboard.setTenantId(TENANT_A);
        when(dashboardMapper.selectOne(any())).thenReturn(dashboard);
        BiDashboard result = tenantGuard.requireChartDashboard(chart);
        assertEquals("dash-a", result.getId());
    }

    @Test
    void datasetInTenant_ok() {
        when(userContextService.currentTenantId()).thenReturn(TENANT_A);
        BiDataset ds = new BiDataset();
        ds.setId("ds-a");
        ds.setTenantId(TENANT_A);
        when(datasetMapper.selectOne(any())).thenReturn(ds);
        assertEquals("ds-a", tenantGuard.requireDataset("ds-a").getId());
    }

    @Test
    void requireDatasetInTenant_explicitTenant_ok() {
        BiDataset ds = new BiDataset();
        ds.setId("ds-b");
        ds.setTenantId("tenant-b");
        when(datasetMapper.selectOne(any())).thenReturn(ds);
        assertEquals("ds-b", tenantGuard.requireDatasetInTenant("ds-b", "tenant-b").getId());
    }
}
