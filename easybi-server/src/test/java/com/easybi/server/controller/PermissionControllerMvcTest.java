package com.easybi.server.controller;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.AopMvcTestConfig;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.dto.AclSubjectOption;
import com.easybi.server.dto.AclSubjectsResponse;
import com.easybi.server.dto.ResourcePermissionRequest;
import com.easybi.server.dto.ResourcePermissionResponse;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.ResourceGuard;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = PermissionController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class, AopMvcTestConfig.class})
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
    private BiResourcePermissionMapper permissionMapper;
    @MockBean
    private ResourceAccessService resourceAccessService;
    @MockBean
    private ResourceGuard resourceGuard;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @BeforeEach
    void authAsAdmin() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("dashboard:manage", "dataset:manage", "datasource:manage"),
                true, null, true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @Test
    void listSubjects_returnsUsersAndRoles() throws Exception {
        when(aclDirectoryService.listSubjects(null, null)).thenReturn(new AclSubjectsResponse(
                List.of(new AclSubjectOption("user", "u1", "alice")),
                List.of(new AclSubjectOption("role", "r1", "viewer"))));

        mockMvc.perform(get("/api/v1/permissions/subjects"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.users[0].subjectId").value("u1"))
                .andExpect(jsonPath("$.data.roles[0].subjectId").value("r1"));

        verify(aclDirectoryService).requireListSubjectsAccess(null, null);
    }

    @Test
    void listSubjects_forbiddenWithoutGlobalManage() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(aclDirectoryService).requireListSubjectsAccess(null, null);

        mockMvc.perform(get("/api/v1/permissions/subjects"))
                .andExpect(status().isForbidden());
    }

    @Test
    void listSubjects_scopedToResource() throws Exception {
        when(aclDirectoryService.listSubjects("dashboard", "d1")).thenReturn(new AclSubjectsResponse(
                List.of(), List.of(new AclSubjectOption("role", "r1", "viewer"))));

        mockMvc.perform(get("/api/v1/permissions/subjects")
                        .param("resourceType", "dashboard")
                        .param("resourceId", "d1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.roles[0].subjectId").value("r1"));

        verify(aclDirectoryService).requireListSubjectsAccess("dashboard", "d1");
    }

    @Test
    void grant_forbiddenWithoutResourceManage() throws Exception {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("d1");
        when(resourceGuard.requireDashboard("d1")).thenReturn(dashboard);
        doThrow(new BizException(403, "Forbidden"))
                .when(resourceAccessService).requireDashboardManage(dashboard);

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
                .andExpect(status().isForbidden());
    }

    @Test
    void list_forbiddenWithoutResourceManage() throws Exception {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("d1");
        when(resourceGuard.requireDashboard("d1")).thenReturn(dashboard);
        doThrow(new BizException(403, "Forbidden"))
                .when(resourceAccessService).requireDashboardManage(dashboard);

        mockMvc.perform(get("/api/v1/permissions")
                        .param("resourceType", "dashboard")
                        .param("resourceId", "d1"))
                .andExpect(status().isForbidden());
    }

    @Test
    void grant_returnsCreatedPermission() throws Exception {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("d1");
        when(resourceGuard.requireDashboard("d1")).thenReturn(dashboard);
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

    @Test
    void revoke_requiresResourceManageForResolvedResource() throws Exception {
        BiResourcePermission perm = new BiResourcePermission();
        perm.setId("perm-ds");
        perm.setResourceType("datasource");
        perm.setResourceId("src-1");
        when(permissionMapper.selectById("perm-ds")).thenReturn(perm);
        doThrow(new BizException(403, "Forbidden"))
                .when(resourceAccessService).requireDataSourceManage("src-1");

        mockMvc.perform(delete("/api/v1/permissions/perm-ds"))
                .andExpect(status().isForbidden());
    }

    @Test
    void revoke_succeedsWithResourceManage() throws Exception {
        BiResourcePermission perm = new BiResourcePermission();
        perm.setId("perm-ds");
        perm.setResourceType("datasource");
        perm.setResourceId("src-1");
        when(permissionMapper.selectById("perm-ds")).thenReturn(perm);

        mockMvc.perform(delete("/api/v1/permissions/perm-ds"))
                .andExpect(status().isOk());
    }
}
