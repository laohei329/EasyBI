package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.exception.BizException;
import com.easybi.server.config.AopMvcTestConfig;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.dto.DashboardCreateRequest;
import com.easybi.server.dto.DashboardDetailResponse;
import com.easybi.server.dto.DashboardSummary;
import com.easybi.server.dto.VersionResponse;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.dashboard.DashboardCrudService;
import com.easybi.server.service.dashboard.DashboardPublishService;
import com.easybi.server.service.dashboard.DashboardTrashService;
import com.easybi.server.service.dashboard.DashboardVersionService;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = DashboardController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class, AopMvcTestConfig.class})
class DashboardControllerMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private DashboardCrudService crudService;
    @MockBean
    private DashboardPublishService publishService;
    @MockBean
    private DashboardTrashService trashService;
    @MockBean
    private DashboardVersionService versionService;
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
    void list_withViewPermission_returnsSummaries() throws Exception {
        when(crudService.list()).thenReturn(List.of(
                new DashboardSummary("dash-1", "Sales", null, 1, false, false, false, false)));

        mockMvc.perform(get("/api/v1/dashboards"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value("dash-1"));

        verify(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);
    }

    @Test
    void list_forbiddenWithoutView() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);

        mockMvc.perform(get("/api/v1/dashboards"))
                .andExpect(status().isForbidden());
    }

    @Test
    void get_requiresDashboardView() throws Exception {
        when(crudService.get("dash-1")).thenReturn(new DashboardDetailResponse(
                "dash-1", "Sales", null, 1, false, false, null, null, null, List.of(), false, false));

        mockMvc.perform(get("/api/v1/dashboards/dash-1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Sales"));
    }

    @Test
    void create_requiresDashboardManage() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission(Permissions.DASHBOARD_MANAGE);

        DashboardCreateRequest body = new DashboardCreateRequest("New", null);
        mockMvc.perform(post("/api/v1/dashboards")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    void save_withViewPermission_delegatesToService() throws Exception {
        when(crudService.save(eq("dash-1"), any())).thenReturn(new VersionResponse("dash-1", 2));

        mockMvc.perform(put("/api/v1/dashboards/dash-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Sales","version":1,"layoutConfig":{"widgets":[]},"charts":[]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(2));

        verify(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);
    }

    @Test
    void listTrash_withViewPermission_delegatesToService() throws Exception {
        when(trashService.listTrash()).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/dashboards/trash"))
                .andExpect(status().isOk());

        verify(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);
        verify(trashService).listTrash();
    }

    @Test
    void listTrash_forbiddenWithoutView() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);

        mockMvc.perform(get("/api/v1/dashboards/trash"))
                .andExpect(status().isForbidden());
    }

    @Test
    void publishReadiness_withViewPermission_delegatesToService() throws Exception {
        when(publishService.getPublishReadiness("dash-1", false))
                .thenReturn(new com.easybi.server.dto.PublishReadinessResponse(List.of()));

        mockMvc.perform(get("/api/v1/dashboards/dash-1/publish-readiness")
                        .param("requireAuth", "false"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.issues").isArray());

        verify(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);
        verify(publishService).getPublishReadiness("dash-1", false);
    }

    @Test
    void checkPublishReadiness_withViewPermission_delegatesToService() throws Exception {
        when(publishService.checkPublishReadiness(eq("dash-1"), any()))
                .thenReturn(new com.easybi.server.dto.PublishReadinessResponse(List.of("issue")));

        mockMvc.perform(post("/api/v1/dashboards/dash-1/publish-readiness")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"requireAuth":false,"charts":[{"id":"c1","widgetId":"w1","datasetId":"ds1","chartType":"bar","title":"T","config":{"chartType":"bar"}}]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.issues[0]").value("issue"));

        verify(permissionChecker).requirePermission(Permissions.DASHBOARD_VIEW);
        verify(publishService).checkPublishReadiness(eq("dash-1"), any());
    }
}
