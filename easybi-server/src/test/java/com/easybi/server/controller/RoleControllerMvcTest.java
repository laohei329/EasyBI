package com.easybi.server.controller;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.AopMvcTestConfig;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.dto.RoleResponse;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.RoleAdminService;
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

import java.util.List;

import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = RoleController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class, AopMvcTestConfig.class})
class RoleControllerMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private RoleAdminService roleAdminService;
    @MockBean
    private PermissionChecker permissionChecker;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    private static final RoleResponse ROLE = new RoleResponse(
            "role-custom", "analyst", "Analyst role",
            List.of("dashboard:view"), false);

    @BeforeEach
    void authAsRoleManager() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "admin-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("role:manage"),
                true, null, true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @Test
    void list_requiresRoleManage() throws Exception {
        when(roleAdminService.list()).thenReturn(List.of(ROLE));

        mockMvc.perform(get("/api/v1/roles"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").value("analyst"));
    }

    @Test
    void list_forbiddenWithoutManage() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission("role:manage");

        mockMvc.perform(get("/api/v1/roles"))
                .andExpect(status().isForbidden());
    }
}
