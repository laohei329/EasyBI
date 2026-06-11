package com.easybi.server.controller;

import com.easybi.common.exception.BizException;
import com.easybi.metadata.adapter.model.ConnectionTestResult;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.dto.DataSourceConfigDto;
import com.easybi.server.dto.DataSourceRequest;
import com.easybi.server.dto.DataSourceResponse;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.DataSourceService;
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

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = DataSourceController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
class DataSourceControllerMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private DataSourceService dataSourceService;
    @MockBean
    private PermissionChecker permissionChecker;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    private static final DataSourceResponse DS = new DataSourceResponse(
            "ds-1",
            "Demo MySQL",
            "mysql",
            "active",
            new DataSourceConfigDto("127.0.0.1", 3306, "demo", "root", null, "demo", null, null, null),
            10,
            30_000,
            null,
            LocalDateTime.now(),
            LocalDateTime.now());

    @BeforeEach
    void authAsDatasourceViewer() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "viewer", "",
                List.of("viewer"), List.of("role-viewer"),
                List.of("datasource:view"),
                true, null, true, "default");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @Test
    void list_requiresDatasourceView() throws Exception {
        when(dataSourceService.list()).thenReturn(List.of(DS));

        mockMvc.perform(get("/api/v1/datasources"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value("ds-1"));
    }

    @Test
    void list_forbiddenWithoutView() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission("datasource:view");

        mockMvc.perform(get("/api/v1/datasources"))
                .andExpect(status().isForbidden());
    }

    @Test
    void get_checksViewPermission() throws Exception {
        when(dataSourceService.getById("ds-1")).thenReturn(DS);

        mockMvc.perform(get("/api/v1/datasources/ds-1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Demo MySQL"));
    }

    @Test
    void create_requiresManage() throws Exception {
        EasyBiUserDetails admin = new EasyBiUserDetails(
                "admin-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("datasource:view", "datasource:manage"),
                true, null, true, "default");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(admin, null, admin.getAuthorities()));

        DataSourceRequest body = new DataSourceRequest(
                "New DS",
                "mysql",
                new DataSourceConfigDto("127.0.0.1", 3306, "demo", "root", "secret", "demo", null, null, null),
                10,
                30_000,
                null);
        when(dataSourceService.create(any())).thenReturn(DS);

        mockMvc.perform(post("/api/v1/datasources")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value("ds-1"));
    }

    @Test
    void create_forbiddenWithoutManage() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission("datasource:manage");

        DataSourceRequest body = new DataSourceRequest(
                "New DS",
                "mysql",
                new DataSourceConfigDto("127.0.0.1", 3306, "demo", "root", "secret", "demo", null, null, null),
                10,
                30_000,
                null);

        mockMvc.perform(post("/api/v1/datasources")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    void update_requiresManage() throws Exception {
        EasyBiUserDetails admin = new EasyBiUserDetails(
                "admin-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("datasource:view", "datasource:manage"),
                true, null, true, "default");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(admin, null, admin.getAuthorities()));

        DataSourceRequest body = new DataSourceRequest(
                "Renamed",
                "mysql",
                new DataSourceConfigDto("127.0.0.1", 3306, "demo", "root", null, "demo", null, null, null),
                10,
                30_000,
                null);
        when(dataSourceService.update(eq("ds-1"), any())).thenReturn(DS);

        mockMvc.perform(put("/api/v1/datasources/ds-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk());
    }

    @Test
    void delete_requiresManage() throws Exception {
        EasyBiUserDetails admin = new EasyBiUserDetails(
                "admin-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("datasource:view", "datasource:manage"),
                true, null, true, "default");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(admin, null, admin.getAuthorities()));

        mockMvc.perform(delete("/api/v1/datasources/ds-1"))
                .andExpect(status().isOk());

        verify(dataSourceService).delete("ds-1");
    }

    @Test
    void testConnection_requiresManage() throws Exception {
        EasyBiUserDetails admin = new EasyBiUserDetails(
                "admin-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("datasource:view", "datasource:manage"),
                true, null, true, "default");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(admin, null, admin.getAuthorities()));

        DataSourceRequest body = new DataSourceRequest(
                "Test",
                "mysql",
                new DataSourceConfigDto("127.0.0.1", 3306, "demo", "root", "secret", "demo", null, null, null),
                10,
                30_000,
                null);
        when(dataSourceService.testConnection(any()))
                .thenReturn(new ConnectionTestResult(true, "ok", 12L));

        mockMvc.perform(post("/api/v1/datasources/test")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.success").value(true));
    }
}
