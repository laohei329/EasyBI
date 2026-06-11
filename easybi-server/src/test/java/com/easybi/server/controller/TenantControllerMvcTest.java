package com.easybi.server.controller;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.dto.TenantCreateRequest;
import com.easybi.server.dto.TenantCreateResponse;
import com.easybi.server.dto.TenantResponse;
import com.easybi.server.dto.TenantUpdateRequest;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.TenantService;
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
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = TenantController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
class TenantControllerMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private TenantService tenantService;
    @MockBean
    private PermissionChecker permissionChecker;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    private static final TenantResponse TENANT = new TenantResponse(
            "default", "Default", "active", "standard",
            LocalDateTime.now(), LocalDateTime.now());

    @BeforeEach
    void authAsPlatformAdmin() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "admin-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("platform:manage"),
                true, null, true, "default");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @Test
    void list_requiresPlatformManage() throws Exception {
        when(tenantService.listAll()).thenReturn(List.of(TENANT));

        mockMvc.perform(get("/api/v1/tenants"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value("default"));
    }

    @Test
    void list_forbiddenWithoutPlatformManage() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission("platform:manage");

        mockMvc.perform(get("/api/v1/tenants"))
                .andExpect(status().isForbidden());
    }

    @Test
    void current_doesNotRequirePlatformManage() throws Exception {
        when(tenantService.getCurrent()).thenReturn(TENANT);

        mockMvc.perform(get("/api/v1/tenants/current"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Default"));
    }

    @Test
    void create_returnsNewTenant() throws Exception {
        TenantCreateRequest body = new TenantCreateRequest(
                "acme", "Acme", "standard", "admin", "Admin123!", "Admin");
        when(tenantService.create(any())).thenReturn(
                new TenantCreateResponse(
                        new TenantResponse("acme", "Acme", "active", "standard",
                                LocalDateTime.now(), LocalDateTime.now()),
                        "admin"));

        mockMvc.perform(post("/api/v1/tenants")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tenant.id").value("acme"));
    }

    @Test
    void update_requiresPlatformManage() throws Exception {
        TenantUpdateRequest body = new TenantUpdateRequest("Renamed", null, null);
        when(tenantService.update("default", body)).thenReturn(TENANT);

        mockMvc.perform(patch("/api/v1/tenants/default")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk());
    }
}
