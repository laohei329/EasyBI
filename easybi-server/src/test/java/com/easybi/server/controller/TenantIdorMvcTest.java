package com.easybi.server.controller;

import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.common.exception.BizException;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.DataSourceService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * P4-103：HTTP 层 IDOR — 他租户资源经 Service 返回 404。
 */
@WebMvcTest(controllers = DataSourceController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
@TestPropertySource(properties = "easybi.datasource.bootstrap.enabled=false")
class TenantIdorMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private DataSourceService dataSourceService;
    @MockBean
    private PermissionChecker permissionChecker;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @BeforeEach
    void authTenantA() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-a", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("datasource:view", "datasource:manage"),
                true, null, true, "tenant-a");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
        when(permissionChecker.hasPermission("datasource:view")).thenReturn(true);
    }

    @Test
    void getDataSource_otherTenant_returns404() throws Exception {
        when(dataSourceService.getById(anyString()))
                .thenThrow(new BizException(404, "Data source not found"));
        mockMvc.perform(get("/api/v1/datasources/src-other"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(404));
    }
}
