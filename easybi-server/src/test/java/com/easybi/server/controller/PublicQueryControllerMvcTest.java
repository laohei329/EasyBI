package com.easybi.server.controller;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryResult;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.RequestRateLimiter;
import com.easybi.server.service.query.PublishedDashboardQueryService;
import com.easybi.server.security.ClientIpResolver;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = PublicQueryController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
class PublicQueryControllerMvcTest {

    private static final String VALID_PUBLISH_TOKEN = "01234567890123456789012345678901";

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private PublishedDashboardQueryService publishedDashboardQueryService;
    @MockBean
    private PublishedDashboardAccess publishedDashboardAccess;
    @MockBean
    private RequestRateLimiter requestRateLimiter;
    @MockBean
    private ClientIpResolver clientIpResolver;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    private static BiDashboard publishedDashboard() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-1");
        dashboard.setIsPublished(1);
        dashboard.setPublishConfig("{\"requireAuth\":false}");
        return dashboard;
    }

    @Test
    void query_successWhenAnonymousAllowed() throws Exception {
        BiDashboard dashboard = publishedDashboard();
        when(clientIpResolver.resolve(any())).thenReturn("127.0.0.1");
        when(publishedDashboardAccess.requireByPublishToken(VALID_PUBLISH_TOKEN, "127.0.0.1")).thenReturn(dashboard);
        when(publishedDashboardQueryService.queryPublishedDashboard(
                eq(dashboard), any(), any(), any()))
                .thenReturn(List.of(ChartQueryResult.success("c1", List.of(), List.of(), 1, false)));

        mockMvc.perform(post("/api/v1/public/dashboards/" + VALID_PUBLISH_TOKEN + "/query")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].chartId").value("c1"));

        verify(publishedDashboardQueryService).requirePublishedQueryAuth(dashboard);
    }

    @Test
    void query_returns401WhenRequireAuthAndAnonymous() throws Exception {
        BiDashboard dashboard = publishedDashboard();
        dashboard.setPublishConfig("{\"requireAuth\":true}");
        when(clientIpResolver.resolve(any())).thenReturn("127.0.0.1");
        when(publishedDashboardAccess.requireByPublishToken(VALID_PUBLISH_TOKEN, "127.0.0.1")).thenReturn(dashboard);
        doThrow(new BizException(401, "Authentication required for this published dashboard"))
                .when(publishedDashboardQueryService).requirePublishedQueryAuth(dashboard);

        mockMvc.perform(post("/api/v1/public/dashboards/" + VALID_PUBLISH_TOKEN + "/query")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Authentication required for this published dashboard"));
    }

    @Test
    void query_returns403WhenAclDeniesAnonymous() throws Exception {
        BiDashboard dashboard = publishedDashboard();
        when(clientIpResolver.resolve(any())).thenReturn("127.0.0.1");
        when(publishedDashboardAccess.requireByPublishToken(VALID_PUBLISH_TOKEN, "127.0.0.1")).thenReturn(dashboard);
        when(publishedDashboardQueryService.queryPublishedDashboard(
                eq(dashboard), any(), any(), any()))
                .thenThrow(new BizException(403, "This dashboard requires authentication"));

        mockMvc.perform(post("/api/v1/public/dashboards/" + VALID_PUBLISH_TOKEN + "/query")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("This dashboard requires authentication"));
    }

    @Test
    void query_returns429WhenRateLimited() throws Exception {
        when(clientIpResolver.resolve(any())).thenReturn("127.0.0.1");
        doThrow(new BizException(429, "Too many requests"))
                .when(requestRateLimiter).checkPublicQueryAllowed("127.0.0.1:" + VALID_PUBLISH_TOKEN);

        mockMvc.perform(post("/api/v1/public/dashboards/" + VALID_PUBLISH_TOKEN + "/query")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().is(429))
                .andExpect(jsonPath("$.message").value("Too many requests"));
    }
}
