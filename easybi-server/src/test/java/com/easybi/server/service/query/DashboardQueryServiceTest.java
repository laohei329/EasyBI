package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.config.DashboardQueryConfiguration;
import com.easybi.server.dto.DraftChartQueryDto;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.ChartConfigFilterMerger;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardQueryServiceTest {

    @Mock
    BiChartMapper chartMapper;
    @Mock
    ChartConfigFilterMerger filterMerger;
    @Mock
    DashboardAccessPolicy dashboardAccessPolicy;
    @Mock
    UserContextService userContextService;
    @Mock
    ChartQuerySupport chartQuerySupport;
    @Mock
    ChartQueryExecutor chartQueryExecutor;

    ObjectMapper objectMapper = new ObjectMapper();

    DashboardQueryService service;

    @Test
    void executeBatch_parallelPath_collectsAllResults() {
        var executor = Executors.newFixedThreadPool(2);
        service = new DashboardQueryService(
                chartMapper, objectMapper, filterMerger, dashboardAccessPolicy, userContextService,
                chartQuerySupport, chartQueryExecutor, executor);
        try {
            BiChart c1 = chart("c1", "w1", "ds1");
            BiChart c2 = chart("c2", "w2", "ds2");
            when(chartMapper.selectList(any())).thenReturn(List.of(c1, c2));
            when(userContextService.currentUserId()).thenReturn("user-1");
            when(filterMerger.filtersForChart(any(), any(), any())).thenReturn(List.of());
            when(filterMerger.merge(any(), any())).thenAnswer(inv -> inv.getArgument(0));
            ObjectNode config = objectMapper.createObjectNode();
            when(chartQuerySupport.resolveChartConfig(any(), any())).thenReturn(config);
            when(chartQuerySupport.resolveChartType(any(), eq(config))).thenReturn("bar");
            when(chartQuerySupport.buildRequest(any(), any(), any(), any())).thenAnswer(inv -> {
                String chartId = inv.getArgument(0);
                return new com.easybi.query.ChartQueryRequest(chartId, "ds", "bar", config);
            });
            when(chartQueryExecutor.execute(any())).thenAnswer(inv -> {
                var req = inv.getArgument(0, com.easybi.query.ChartQueryRequest.class);
                return ChartQueryResult.success(req.chartId(), List.of(), List.of(), 0L, false);
            });

            List<ChartQueryResult> results = service.executeBatch(
                    "dash-1", null, List.of(), null, null, null, false);

            assertEquals(2, results.size());
            assertTrue(results.stream().anyMatch(r -> "c1".equals(r.chartId())));
            assertTrue(results.stream().anyMatch(r -> "c2".equals(r.chartId())));
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void queryDashboard_withDraftCharts_requiresDashboardManage() {
        var executor = Executors.newSingleThreadExecutor();
        service = new DashboardQueryService(
                chartMapper, objectMapper, filterMerger, dashboardAccessPolicy, userContextService,
                chartQuerySupport, chartQueryExecutor, executor);
        try {
            BiDashboard dashboard = new BiDashboard();
            dashboard.setId("dash-1");
            when(dashboardAccessPolicy.requireView("dash-1")).thenReturn(dashboard);
            doThrow(new BizException(403, "Forbidden"))
                    .when(dashboardAccessPolicy).requireEdit("dash-1");

            DraftChartQueryDto draft = new DraftChartQueryDto("draft-1", "ds-1", "bar", "w1");

            assertThrows(BizException.class, () -> service.queryDashboard(
                    "dash-1", null, List.of(), null, null, List.of(draft)));

            verify(dashboardAccessPolicy).requireEdit("dash-1");
            verify(chartMapper, never()).selectList(any());
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void isSkippablePublicChartError_matchesKnownMessages() {
        assertTrue(DashboardQueryService.isSkippablePublicChartError(
                new BizException(403, "Dataset not approved for public access")));
        assertTrue(DashboardQueryService.isSkippablePublicChartError(
                new BizException(403, "Chart type not allowed on public dashboards: map")));
    }

    private static BiChart chart(String id, String widgetId, String datasetId) {
        BiChart c = new BiChart();
        c.setId(id);
        c.setWidgetId(widgetId);
        c.setDatasetId(datasetId);
        c.setChartType("bar");
        c.setConfig("{}");
        return c;
    }
}
