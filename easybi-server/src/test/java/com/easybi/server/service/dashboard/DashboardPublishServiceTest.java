package com.easybi.server.service.dashboard;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.dto.ChartDto;
import com.easybi.server.dto.PublishReadinessCheckRequest;
import com.easybi.server.dto.PublishRequest;
import com.easybi.server.dto.PublishResponse;
import com.easybi.server.dto.VersionResponse;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.mapper.BiDatasetMapper;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.service.query.ChartQuerySupport;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardPublishServiceTest {

    @Mock
    DashboardSupport support;
    @Mock
    DashboardAccessPolicy dashboardAccessPolicy;
    @Mock
    DashboardVersionService versionService;
    @Mock
    BiDatasetMapper datasetMapper;
    @Mock
    BiDashboardMapper dashboardMapper;
    @Mock
    BiChartMapper chartMapper;
    @Mock
    ChartQuerySupport chartQuerySupport;

    @InjectMocks
    DashboardPublishService publishService;

    @Test
    void publish_setsTokenAndPublishedFlag() {
        BiDashboard dashboard = unpublishedDashboard("dash-1");
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);
        when(support.dashboardMapper()).thenReturn(dashboardMapper);

        PublishResponse response = publishService.publish("dash-1", new PublishRequest(null, true));

        assertEquals("dash-1", response.dashboardId());
        assertNotNull(response.publishToken());
        assertTrue(response.publishUrl().startsWith("/public/dashboard/"));
        assertEquals(1, dashboard.getIsPublished());
        verify(versionService).saveVersionSnapshot(dashboard);
        verify(dashboardMapper).updateById(dashboard);
        verify(support).notifyDashboardUpdated(dashboard, "publish");
    }

    @Test
    void publish_anonymousWithoutPublishSafeDataset_rejects() {
        BiDashboard dashboard = unpublishedDashboard("dash-1");
        BiChart chart = new BiChart();
        chart.setDatasetId("ds-1");
        chart.setChartType("bar");
        BiDataset dataset = new BiDataset();
        dataset.setPublishSafe(0);

        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);
        when(support.chartMapper()).thenReturn(chartMapper);
        when(chartMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(chart));
        when(support.objectMapper()).thenReturn(new com.fasterxml.jackson.databind.ObjectMapper());
        when(chartQuerySupport.resolveChartType(eq("bar"), any())).thenReturn("bar");
        when(datasetMapper.selectById("ds-1")).thenReturn(dataset);

        BizException ex = assertThrows(BizException.class,
                () -> publishService.publish("dash-1", new PublishRequest(null, false)));
        assertEquals(400, ex.getCode());
        verify(dashboardMapper, never()).updateById(any(BiDashboard.class));
    }

    @Test
    void publish_anonymousWithTableChart_rejects() {
        BiDashboard dashboard = unpublishedDashboard("dash-1");
        BiChart chart = new BiChart();
        chart.setDatasetId("ds-1");
        chart.setChartType("table");

        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);
        when(support.chartMapper()).thenReturn(chartMapper);
        when(chartMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(chart));
        when(support.objectMapper()).thenReturn(new com.fasterxml.jackson.databind.ObjectMapper());
        when(chartQuerySupport.resolveChartType(eq("table"), any())).thenReturn("table");

        BizException ex = assertThrows(BizException.class,
                () -> publishService.publish("dash-1", new PublishRequest(null, false)));
        assertEquals(400, ex.getCode());
        assertTrue(ex.getMessage().contains("表格"));
        verify(dashboardMapper, never()).updateById(any(BiDashboard.class));
    }

    @Test
    void unpublish_clearsPublishFields() {
        BiDashboard dashboard = publishedDashboard("dash-1");
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);
        when(support.dashboardMapper()).thenReturn(dashboardMapper);

        VersionResponse response = publishService.unpublish("dash-1");

        assertEquals("dash-1", response.id());
        assertEquals(0, dashboard.getIsPublished());
        assertEquals(null, dashboard.getPublishToken());
        verify(dashboardMapper).updateById(dashboard);
        verify(support).notifyDashboardUpdated(dashboard, "unpublish");
    }

    @Test
    void unpublish_whenNotPublished_rejects() {
        BiDashboard dashboard = unpublishedDashboard("dash-1");
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);

        BizException ex = assertThrows(BizException.class, () -> publishService.unpublish("dash-1"));
        assertEquals(400, ex.getCode());
    }

    @Test
    void rotatePublishToken_whenNotPublished_rejects() {
        BiDashboard dashboard = unpublishedDashboard("dash-1");
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);

        BizException ex = assertThrows(BizException.class,
                () -> publishService.rotatePublishToken("dash-1", new PublishRequest(7, null)));
        assertEquals(400, ex.getCode());
    }

    @Test
    void rotatePublishToken_rotatesTokenWithoutChangingPublishedFlag() {
        BiDashboard dashboard = publishedDashboard("dash-1");
        dashboard.setPublishToken("old-token");
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);
        when(support.dashboardMapper()).thenReturn(dashboardMapper);
        when(support.parsePublishRequireAuth(dashboard)).thenReturn(true);

        PublishResponse response = publishService.rotatePublishToken("dash-1", new PublishRequest(7, null));

        assertEquals("dash-1", response.dashboardId());
        assertNotNull(response.publishToken());
        assertTrue(!"old-token".equals(response.publishToken()));
        assertEquals(1, dashboard.getIsPublished());
        ArgumentCaptor<BiDashboard> captor = ArgumentCaptor.forClass(BiDashboard.class);
        verify(dashboardMapper).updateById(captor.capture());
        assertNotNull(captor.getValue().getPublishTokenExpiresAt());
        verify(support).notifyDashboardUpdated(dashboard, "rotatePublishToken");
        verify(versionService, never()).saveVersionSnapshot(any());
    }

    @Test
    void publishReadiness_anonymousWithTableChart_returnsIssue() {
        BiDashboard dashboard = unpublishedDashboard("dash-1");
        BiChart chart = new BiChart();
        chart.setId("c1");
        chart.setChartType("table");
        chart.setTitle("Sales Table");
        BiDataset dataset = new BiDataset();
        dataset.setPublishSafe(1);

        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);
        when(support.chartMapper()).thenReturn(chartMapper);
        when(chartMapper.selectList(any(LambdaQueryWrapper.class))).thenReturn(List.of(chart));
        when(support.objectMapper()).thenReturn(new com.fasterxml.jackson.databind.ObjectMapper());
        when(chartQuerySupport.resolveChartType(eq("table"), any())).thenReturn("table");

        var response = publishService.getPublishReadiness("dash-1", false);

        assertEquals(1, response.issues().size());
        assertTrue(response.issues().get(0).contains("表格"));
    }

    @Test
    void publishReadiness_requireAuthTrue_returnsEmpty() {
        BiDashboard dashboard = unpublishedDashboard("dash-1");
        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);

        var response = publishService.getPublishReadiness("dash-1", true);

        assertTrue(response.issues().isEmpty());
        verify(chartMapper, never()).selectList(any());
    }

    @Test
    void checkPublishReadiness_draftTableChart_returnsIssue() {
        BiDashboard dashboard = unpublishedDashboard("dash-1");
        var om = new com.fasterxml.jackson.databind.ObjectMapper();
        ChartDto chart = new ChartDto(
                "c1", "w1", "ds-1", "table", "Draft Table", om.createObjectNode());

        when(dashboardAccessPolicy.requireManage("dash-1")).thenReturn(dashboard);
        when(chartQuerySupport.resolveChartType(eq("table"), any())).thenReturn("table");

        var response = publishService.checkPublishReadiness(
                "dash-1", new PublishReadinessCheckRequest(false, List.of(chart)));

        assertFalse(response.issues().isEmpty());
        assertTrue(response.issues().get(0).contains("表格"));
        verify(chartMapper, never()).selectList(any());
    }

    private static BiDashboard unpublishedDashboard(String id) {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId(id);
        dashboard.setIsPublished(0);
        dashboard.setVersion(1);
        return dashboard;
    }

    private static BiDashboard publishedDashboard(String id) {
        BiDashboard dashboard = unpublishedDashboard(id);
        dashboard.setIsPublished(1);
        dashboard.setPublishToken("tok");
        dashboard.setPublishUrl("/public/dashboard/tok");
        return dashboard;
    }
}
