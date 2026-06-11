package com.easybi.server.controller;

import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.dto.AclSubjectOption;
import com.easybi.server.dto.AclSubjectsResponse;
import com.easybi.server.dto.ResourcePermissionRequest;
import com.easybi.server.dto.ResourcePermissionResponse;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.AclDirectoryService;
import com.easybi.server.service.ResourcePermissionService;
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
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = PermissionController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
class PermissionControllerMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ResourcePermissionService permissionService;
    @MockBean
    private AclDirectoryService aclDirectoryService;
    @MockBean
    private PermissionChecker permissionChecker;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @BeforeEach
    void authAsAdmin() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("dashboard:manage", "dataset:manage", "datasource:manage"),
                true, null, true, "default");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
        when(permissionChecker.hasPermission("dashboard:manage")).thenReturn(true);
        when(permissionChecker.hasPermission("dataset:manage")).thenReturn(true);
        when(permissionChecker.hasPermission("datasource:manage")).thenReturn(true);
    }

    @Test
    void listSubjects_returnsUsersAndRoles() throws Exception {
        when(aclDirectoryService.listSubjects()).thenReturn(new AclSubjectsResponse(
                List.of(new AclSubjectOption("user", "u1", "alice")),
                List.of(new AclSubjectOption("role", "r1", "viewer"))));

        mockMvc.perform(get("/api/v1/permissions/subjects"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.users[0].subjectId").value("u1"))
                .andExpect(jsonPath("$.data.roles[0].subjectId").value("r1"));
    }

    @Test
    void grant_returnsCreatedPermission() throws Exception {
        when(permissionService.grant(any(ResourcePermissionRequest.class)))
                .thenReturn(new ResourcePermissionResponse(
                        "perm-1", "dashboard", "d1", "role", "role-viewer", "view",
                        LocalDateTime.now()));

        mockMvc.perform(post("/api/v1/permissions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "resourceType": "dashboard",
                                  "resourceId": "d1",
                                  "subjectType": "role",
                                  "subjectId": "role-viewer",
                                  "permission": "view"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value("perm-1"));
    }
}
