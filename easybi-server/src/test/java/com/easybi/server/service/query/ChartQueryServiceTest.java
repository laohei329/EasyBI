package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiChart;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.TenantGuard;
import com.easybi.server.service.ChartConfigFilterMerger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ChartQueryServiceTest {

    @Mock
    BiChartMapper chartMapper;
    @Mock
    ChartConfigFilterMerger filterMerger;
    @Mock
    DashboardAccessPolicy dashboardAccessPolicy;
    @Mock
    ResourceAccessService resourceAccessService;
    @Mock
    TenantGuard tenantGuard;
    @Mock
    ChartQuerySupport chartQuerySupport;
    @Mock
    ChartQueryExecutor chartQueryExecutor;

    private ChartQueryService service;

    @BeforeEach
    void setUp() {
        service = new ChartQueryService(
                chartMapper,
                filterMerger,
                dashboardAccessPolicy,
                resourceAccessService,
                tenantGuard,
                chartQuerySupport,
                chartQueryExecutor);
    }

    @Test
    void validateChartExportAccess_chartNotFound_returns404() {
        when(chartMapper.selectById("c-missing")).thenReturn(null);

        BizException ex = assertThrows(BizException.class,
                () -> service.validateChartExportAccess("c-missing"));
        assertEquals(404, ex.getCode());
    }

    @Test
    void validateChartExportAccess_missingDataset_returns400() {
        BiChart chart = new BiChart();
        chart.setId("c1");
        chart.setDatasetId("");
        when(chartMapper.selectById("c1")).thenReturn(chart);
        when(dashboardAccessPolicy.requireChartAccess(chart)).thenReturn(new com.easybi.server.entity.BiDashboard());

        BizException ex = assertThrows(BizException.class,
                () -> service.validateChartExportAccess("c1"));
        assertEquals(400, ex.getCode());
    }

    @Test
    void validateChartExportAccess_success_checksDatasetView() {
        BiChart chart = new BiChart();
        chart.setId("c1");
        chart.setDatasetId("ds-1");
        when(chartMapper.selectById("c1")).thenReturn(chart);
        when(dashboardAccessPolicy.requireChartAccess(chart)).thenReturn(new com.easybi.server.entity.BiDashboard());

        BiChart result = service.validateChartExportAccess("c1");

        assertEquals("c1", result.getId());
        verify(dashboardAccessPolicy).requireChartAccess(chart);
        verify(resourceAccessService).requireDatasetView("ds-1");
    }
}
