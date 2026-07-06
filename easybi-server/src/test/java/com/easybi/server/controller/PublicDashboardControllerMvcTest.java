package com.easybi.server.controller;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.dto.FieldValuesResult;
import com.easybi.server.dto.PublicDashboardDetailResponse;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.ClientIpResolver;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.RequestRateLimiter;
import com.easybi.server.service.DatasetService;
import com.easybi.server.service.dashboard.DashboardCrudService;
import com.easybi.server.service.query.PublishedDashboardQueryService;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = PublicDashboardController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
class PublicDashboardControllerMvcTest {

    private static final String VALID_PUBLISH_TOKEN = "01234567890123456789012345678901";

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private DashboardCrudService crudService;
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
    @MockBean
    private DatasetService datasetService;

    private static BiDashboard publishedDashboard() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-1");
        dashboard.setIsPublished(1);
        return dashboard;
    }

    @Test
    void get_returns401WhenAnonymous() throws Exception {
        BiDashboard dashboard = publishedDashboard();
        when(clientIpResolver.resolve(any())).thenReturn("127.0.0.1");
        when(publishedDashboardAccess.requireByPublishToken(VALID_PUBLISH_TOKEN, "127.0.0.1")).thenReturn(dashboard);
        doThrow(new BizException(401, "Authentication required for this published dashboard"))
                .when(publishedDashboardQueryService).requirePublishedMetadataAccess(dashboard);

        mockMvc.perform(get("/api/v1/public/dashboards/" + VALID_PUBLISH_TOKEN))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Authentication required for this published dashboard"));
    }

    @Test
    void get_successWhenAuthenticated() throws Exception {
        BiDashboard dashboard = publishedDashboard();
        when(clientIpResolver.resolve(any())).thenReturn("127.0.0.1");
        when(publishedDashboardAccess.requireByPublishToken(VALID_PUBLISH_TOKEN, "127.0.0.1")).thenReturn(dashboard);
        when(crudService.getPublicDetail(dashboard)).thenReturn(new PublicDashboardDetailResponse(
                "dash-1",
                "Demo",
                null,
                1,
                true,
                JsonNodeFactory.instance.objectNode(),
                JsonNodeFactory.instance.objectNode(),
                List.of()));

        mockMvc.perform(get("/api/v1/public/dashboards/" + VALID_PUBLISH_TOKEN))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value("dash-1"))
                .andExpect(jsonPath("$.data.name").value("Demo"));

        verify(requestRateLimiter).checkPublicMetadataAllowed("127.0.0.1:" + VALID_PUBLISH_TOKEN);
        verify(publishedDashboardQueryService).requirePublishedMetadataAccess(dashboard);
    }

    @Test
    void get_returns404WhenPublishTokenUnknown() throws Exception {
        when(clientIpResolver.resolve(any())).thenReturn("127.0.0.1");
        doThrow(new BizException(404, "Published dashboard not found"))
                .when(publishedDashboardAccess).requireByPublishToken("missing", "127.0.0.1");

        mockMvc.perform(get("/api/v1/public/dashboards/missing"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Published dashboard not found"));
    }

    @Test
    void get_returns403WhenAclDeniesAnonymous() throws Exception {
        BiDashboard dashboard = publishedDashboard();
        when(clientIpResolver.resolve(any())).thenReturn("127.0.0.1");
        when(publishedDashboardAccess.requireByPublishToken(VALID_PUBLISH_TOKEN, "127.0.0.1")).thenReturn(dashboard);
        doThrow(new BizException(403, "This dashboard requires authentication"))
                .when(publishedDashboardQueryService).requirePublishedMetadataAccess(dashboard);

        mockMvc.perform(get("/api/v1/public/dashboards/" + VALID_PUBLISH_TOKEN))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("This dashboard requires authentication"));
    }

    @Test
    void get_returns429WhenRateLimited() throws Exception {
        when(clientIpResolver.resolve(any())).thenReturn("127.0.0.1");
        doThrow(new BizException(429, "Too many requests"))
                .when(requestRateLimiter).checkPublicMetadataAllowed(eq("127.0.0.1:" + VALID_PUBLISH_TOKEN));

        mockMvc.perform(get("/api/v1/public/dashboards/" + VALID_PUBLISH_TOKEN))
                .andExpect(status().is(429))
                .andExpect(jsonPath("$.message").value("Too many requests"));
    }

    @Test
    void fieldValues_successWhenAuthenticated() throws Exception {
        BiDashboard dashboard = publishedDashboard();
        when(clientIpResolver.resolve(any())).thenReturn("127.0.0.1");
        when(publishedDashboardAccess.requireByPublishToken(VALID_PUBLISH_TOKEN, "127.0.0.1")).thenReturn(dashboard);
        when(datasetService.listFieldValuesForPublishedDashboard(
                eq(dashboard), eq("ds-1"), eq("region"),
                eq(null), eq(null), eq(null), eq(null), eq(null),
                eq(null), eq(null), eq(null)))
                .thenReturn(new FieldValuesResult(List.of(), 3L));

        mockMvc.perform(get("/api/v1/public/dashboards/" + VALID_PUBLISH_TOKEN
                        + "/datasets/ds-1/fields/region/values"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.elapsedMs").value(3));

        verify(publishedDashboardQueryService).requirePublishedMetadataAccess(dashboard);
        verify(datasetService).listFieldValuesForPublishedDashboard(
                eq(dashboard), eq("ds-1"), eq("region"),
                eq(null), eq(null), eq(null), eq(null), eq(null),
                eq(null), eq(null), eq(null));
    }
}
