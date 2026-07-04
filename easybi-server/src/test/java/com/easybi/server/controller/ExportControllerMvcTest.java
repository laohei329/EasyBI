package com.easybi.server.controller;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.AopMvcTestConfig;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.dto.ExportTaskResponse;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.ExportService;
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

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = ExportController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class, AopMvcTestConfig.class})
class ExportControllerMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ExportService exportService;
    @MockBean
    private PermissionChecker permissionChecker;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @BeforeEach
    void authAsAdmin() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("dashboard:view", "dashboard:manage"),
                true, null, true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @Test
    void listTasks_returnsUserTasks() throws Exception {
        when(exportService.listMyTasks()).thenReturn(List.of(
                new ExportTaskResponse(
                        "task-1", "chart_excel", "chart", "chart-1",
                        "completed", 100, null,
                        LocalDateTime.now().plusDays(1),
                        LocalDateTime.now(), LocalDateTime.now())));

        mockMvc.perform(get("/api/v1/export/tasks"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value("task-1"))
                .andExpect(jsonPath("$.data[0].status").value("completed"));
    }

    @Test
    void listTasks_forbiddenWithoutView() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission("dashboard:view");

        mockMvc.perform(get("/api/v1/export/tasks"))
                .andExpect(status().isForbidden());
    }

    @Test
    void getTask_returnsTaskDetail() throws Exception {
        when(exportService.getTask("task-1")).thenReturn(
                new ExportTaskResponse(
                        "task-1", "chart_excel", "chart", "chart-abc",
                        "running", 50, null, null,
                        LocalDateTime.now(), LocalDateTime.now()));

        mockMvc.perform(get("/api/v1/export/tasks/task-1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.resourceId").value("chart-abc"))
                .andExpect(jsonPath("$.data.progress").value(50));
    }

    @Test
    void downloadTask_returnsExcelBytes() throws Exception {
        when(exportService.getTask(anyString())).thenReturn(
                new ExportTaskResponse(
                        "task-1", "chart_excel", "chart", "chart-abc",
                        "completed", 100, null, null,
                        LocalDateTime.now(), LocalDateTime.now()));
        when(exportService.downloadTaskFile("task-1")).thenReturn(new byte[] { 1, 2, 3 });

        mockMvc.perform(get("/api/v1/export/tasks/task-1/download"))
                .andExpect(status().isOk());
    }

    @Test
    void downloadTask_forbiddenWhenNotOwner() throws Exception {
        when(exportService.getTask("task-1"))
                .thenThrow(new BizException(403, "Forbidden"));

        mockMvc.perform(get("/api/v1/export/tasks/task-1/download"))
                .andExpect(status().isForbidden());
    }

    @Test
    void exportChartExcel_forbiddenWhenOverridesWithoutView() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission("dashboard:view");

        mockMvc.perform(post("/api/v1/export/chart/chart-1/excel")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "chartConfigOverrides": {
                                    "chart-1": { "chartType": "bar" }
                                  }
                                }
                                """))
                .andExpect(status().isForbidden());
    }
}
