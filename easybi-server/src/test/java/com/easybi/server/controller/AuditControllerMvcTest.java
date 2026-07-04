package com.easybi.server.controller;

import com.easybi.common.result.PageResult;
import com.easybi.server.config.AopMvcTestConfig;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.dto.OperationAuditEntry;
import com.easybi.server.dto.QueryAuditEntry;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.OperationAuditQueryService;
import com.easybi.server.service.QueryAuditQueryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AuditController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class, AopMvcTestConfig.class})
class AuditControllerMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private OperationAuditQueryService operationAuditQueryService;
    @MockBean
    private QueryAuditQueryService queryAuditQueryService;
    @MockBean
    private PermissionChecker permissionChecker;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @BeforeEach
    void authAsAdmin() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("audit:view", "dashboard:manage"),
                true, null, true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @Test
    void listOperations_requiresAuditView() throws Exception {
        when(operationAuditQueryService.listOperations(anyInt(), anyInt(), any(), any(), any(), any(), any(), any()))
                .thenReturn(new PageResult<>(List.of(
                        new OperationAuditEntry(
                                "log-1", "user-1", "admin",
                                "dashboard.save", "dashboard", "d1",
                                "{}", "127.0.0.1", true, null,
                                LocalDateTime.now())),
                        1, 1, 20));

        mockMvc.perform(get("/api/v1/audit/operations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].action").value("dashboard.save"));
    }

    @Test
    void listQueries_returnsPagedData() throws Exception {
        when(queryAuditQueryService.listQueries(anyInt(), anyInt(), any(), any(), any(), any(), any(), any()))
                .thenReturn(new PageResult<>(List.of(
                        new QueryAuditEntry(
                                "q-1", "user-1", "admin",
                                "c1", "ds1", "SELECT 1", 120, 10, 1000, false, false, null,
                                LocalDateTime.now())),
                        1, 1, 20));

        mockMvc.perform(get("/api/v1/audit/queries"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].chartId").value("c1"));
    }
}
