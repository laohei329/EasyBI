package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.config.AopMvcTestConfig;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.query.ChartQueryService;
import com.easybi.server.service.query.DashboardQueryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = QueryController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class, AopMvcTestConfig.class})
class QueryControllerMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ChartQueryService chartQueryService;
    @MockBean
    private DashboardQueryService dashboardQueryService;
    @MockBean
    private PermissionChecker permissionChecker;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @BeforeEach
    void authAsViewer() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "viewer", "",
                List.of("viewer"), List.of("role-viewer"),
                List.of(Permissions.DASHBOARD_VIEW),
                true, null, true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @Test
    void queryChart_requiresDashboardView() throws Exception {
        when(chartQueryService.queryChart(eq("chart-1"), isNull(), isNull()))
                .thenReturn(ChartQueryResult.success("chart-1", List.of(), List.of(), 12, false));

        mockMvc.perform(post("/api/v1/query/chart")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"chartId":"chart-1"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chartId").value("chart-1"))
                .andExpect(header().string("X-Cache-Hit", "false"));
    }

    @Test
    void queryChart_forbiddenWithoutView() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);

        mockMvc.perform(post("/api/v1/query/chart")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"chartId":"chart-1"}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void queryPreview_withChartId_delegatesToService() throws Exception {
        when(chartQueryService.queryChartPreview(eq("chart-1"), eq("ds-1"), eq("bar"), any(), any()))
                .thenReturn(ChartQueryResult.success("chart-1", List.of(), List.of(), 8, true));

        mockMvc.perform(post("/api/v1/query/preview")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"chartId":"chart-1","datasetId":"ds-1","chartType":"bar","chartConfig":{"chartType":"bar"}}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chartId").value("chart-1"))
                .andExpect(header().string("X-Cache-Hit", "true"));

        verify(chartQueryService).queryChartPreview(eq("chart-1"), eq("ds-1"), eq("bar"), any(), any());
        verify(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);
    }

    @Test
    void queryPreview_requiresDashboardView() throws Exception {
        when(chartQueryService.queryChartPreview(any(), any(), any(), any(), any()))
                .thenReturn(ChartQueryResult.success("draft-1", List.of(), List.of(), 8, true));

        mockMvc.perform(post("/api/v1/query/preview")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"datasetId":"ds-1","chartType":"bar","chartConfig":{"chartType":"bar"}}
                                """))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Cache-Hit", "true"));

        verify(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);
    }

    @Test
    void queryPreview_forbiddenWithoutView() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);

        mockMvc.perform(post("/api/v1/query/preview")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"datasetId":"ds-1","chartType":"bar","chartConfig":{"chartType":"bar"}}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void queryChart_withChartConfig_requiresDashboardViewAtController() throws Exception {
        when(chartQueryService.queryChart(any(), any(), any()))
                .thenReturn(ChartQueryResult.success("chart-1", List.of(), List.of(), 12, false));

        mockMvc.perform(post("/api/v1/query/chart")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"chartId":"chart-1","chartConfig":{"chartType":"bar"}}
                                """))
                .andExpect(status().isOk());

        verify(permissionChecker, never()).requirePermission(Permissions.DASHBOARD_MANAGE);
        verify(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);
    }

    @Test
    void queryChart_withChartConfig_forbiddenWithoutView() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);

        mockMvc.perform(post("/api/v1/query/chart")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"chartId":"chart-1","chartConfig":{"chartType":"bar"}}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void queryDashboard_withDraftCharts_requiresDashboardViewAtController() throws Exception {
        when(dashboardQueryService.queryDashboard(any(), any(), any(), any(), any(), any()))
                .thenReturn(List.of());

        mockMvc.perform(post("/api/v1/query/dashboard/dash-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"draftCharts":[{"id":"draft-1","datasetId":"ds-1","chartType":"bar"}]}
                                """))
                .andExpect(status().isOk());

        verify(permissionChecker, never()).requirePermission(Permissions.DASHBOARD_MANAGE);
        verify(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);
    }

    @Test
    void queryDashboard_requiresDashboardView() throws Exception {
        when(dashboardQueryService.queryDashboard(
                eq("dash-1"), isNull(), isNull(), isNull(), isNull(), isNull()))
                .thenReturn(List.of(ChartQueryResult.success("c1", List.of(), List.of(), 5, false)));

        mockMvc.perform(post("/api/v1/query/dashboard/dash-1")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].chartId").value("c1"));

        verify(dashboardQueryService).queryDashboard(
                eq("dash-1"), isNull(), isNull(), isNull(), isNull(), isNull());
    }
}
