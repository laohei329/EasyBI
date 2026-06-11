package com.easybi.server.integration;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.controller.QueryController;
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
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = QueryController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
class QueryIntegrationTest {

    @Autowired
    MockMvc mockMvc;

    @MockBean
    ChartQueryService chartQueryService;
    @MockBean
    DashboardQueryService dashboardQueryService;
    @MockBean
    PermissionChecker permissionChecker;
    @MockBean
    JwtAuthenticationFilter jwtAuthenticationFilter;

    @BeforeEach
    void auth() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "admin", "", List.of("admin"), List.of("role-admin"),
                List.of("dashboard:view"), true, null, true, "default");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @Test
    void queryDashboardReturnsChartResults() throws Exception {
        when(dashboardQueryService.queryDashboard(eq("dash-1"), any(), any(), any(), any(), any()))
                .thenReturn(List.of(ChartQueryResult.success("chart-1", List.of("a"), List.of(), 5L, false)));

        mockMvc.perform(post("/api/v1/query/dashboard/dash-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].chartId").value("chart-1"));
    }

    @Test
    void queryDashboardMapsBizExceptionToR() throws Exception {
        when(dashboardQueryService.queryDashboard(eq("dash-1"), any(), any(), any(), any(), any()))
                .thenThrow(new BizException(403, "Chart type not allowed"));

        mockMvc.perform(post("/api/v1/query/dashboard/dash-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));
    }
}
