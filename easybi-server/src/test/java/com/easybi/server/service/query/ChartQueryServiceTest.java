package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.entity.BiChart;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.ResourceGuard;
import com.easybi.server.service.ChartConfigFilterMerger;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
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
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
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
    ResourceGuard resourceGuard;
    @Mock
    ChartQuerySupport chartQuerySupport;
    @Mock
    ChartQueryExecutor chartQueryExecutor;

    private ChartQueryService service;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        service = new ChartQueryService(
                chartMapper,
                filterMerger,
                dashboardAccessPolicy,
                resourceAccessService,
                resourceGuard,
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
        when(dashboardAccessPolicy.requireChartAccess(chart)).thenReturn(chart);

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
        when(dashboardAccessPolicy.requireChartAccess(chart)).thenReturn(chart);

        BiChart result = service.validateChartExportAccess("c1");

        assertEquals("c1", result.getId());
        verify(dashboardAccessPolicy).requireChartAccess(chart);
        verify(resourceAccessService).requireDatasetView("ds-1");
    }

    @Test
    void queryChartPreview_withoutChartId_requiresDatasetEdit() {
        ObjectNode config = objectMapper.createObjectNode().put("chartType", "bar");
        when(filterMerger.merge(eq(config), eq(null))).thenReturn(config);
        when(chartQuerySupport.buildRequest(eq("preview"), eq("ds-1"), eq("bar"), eq(config)))
                .thenReturn(new com.easybi.query.ChartQueryRequest("preview", "ds-1", "bar", config));
        when(chartQueryExecutor.execute(any())).thenReturn(
                ChartQueryResult.success("preview", List.of(), List.of(), 1L, false));

        service.queryChartPreview(null, "ds-1", "bar", config, null);

        verify(resourceAccessService).requireDatasetEdit("ds-1");
        verify(resourceGuard).requireDataset("ds-1");
        verify(chartMapper, never()).selectById(any());
    }

    @Test
    void queryChartPreview_withChartId_validatesChartAccess() {
        BiChart chart = new BiChart();
        chart.setId("c1");
        chart.setDatasetId("ds-1");
        when(chartMapper.selectById("c1")).thenReturn(chart);
        when(dashboardAccessPolicy.requireChartAccess(chart)).thenReturn(chart);

        ObjectNode config = objectMapper.createObjectNode().put("chartType", "bar");
        when(filterMerger.merge(eq(config), eq(null))).thenReturn(config);
        when(chartQuerySupport.buildRequest(eq("c1"), eq("ds-1"), eq("bar"), eq(config)))
                .thenReturn(new com.easybi.query.ChartQueryRequest("c1", "ds-1", "bar", config));
        when(chartQueryExecutor.execute(any())).thenReturn(
                ChartQueryResult.success("c1", List.of(), List.of(), 1L, false));

        service.queryChartPreview("c1", "ds-1", "bar", config, null);

        verify(dashboardAccessPolicy).requireChartAccess(chart);
        verify(resourceAccessService).requireDatasetView("ds-1");
        verify(resourceGuard, never()).requireDataset(any());
    }

    @Test
    void queryChartPreview_withChartId_mismatchedDataset_returns400() {
        BiChart chart = new BiChart();
        chart.setId("c1");
        chart.setDatasetId("ds-1");
        when(chartMapper.selectById("c1")).thenReturn(chart);
        when(dashboardAccessPolicy.requireChartAccess(chart)).thenReturn(chart);

        ObjectNode config = objectMapper.createObjectNode().put("chartType", "bar");

        BizException ex = assertThrows(BizException.class,
                () -> service.queryChartPreview("c1", "ds-other", "bar", config, null));
        assertEquals(400, ex.getCode());
    }

    @Test
    void queryChartPreview_withChartId_notFound_returns404() {
        when(chartMapper.selectById("c-missing")).thenReturn(null);
        ObjectNode config = objectMapper.createObjectNode().put("chartType", "bar");

        BizException ex = assertThrows(BizException.class,
                () -> service.queryChartPreview("c-missing", "ds-1", "bar", config, null));
        assertEquals(404, ex.getCode());
    }

    @Test
    void queryChart_withConfigOverride_requiresDashboardManage() {
        BiChart chart = new BiChart();
        chart.setId("c1");
        chart.setDashboardId("dash-1");
        chart.setDatasetId("ds-1");
        chart.setChartType("bar");
        when(chartMapper.selectById("c1")).thenReturn(chart);
        doThrow(new BizException(403, "Forbidden"))
                .when(dashboardAccessPolicy).requireEdit("dash-1");

        ObjectNode config = objectMapper.createObjectNode().put("chartType", "bar");

        assertThrows(BizException.class, () -> service.queryChart("c1", config, null));
        verify(dashboardAccessPolicy).requireEdit("dash-1");
        verify(chartQueryExecutor, never()).execute(any());
    }
}
