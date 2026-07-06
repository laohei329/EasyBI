package com.easybi.server.security;

import com.easybi.common.constants.BuiltinRoles;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.Mockito.when;

/**
 * 内置 role-admin 跳过全部 ACL（含 deny），见 {@link ResourceAccessService} 类注释。
 */
@ExtendWith(MockitoExtension.class)
class ResourceAccessServiceAdminAclTest {

    @Mock
    BiResourcePermissionMapper permissionMapper;
    @Mock
    BiChartMapper chartMapper;
    @Mock
    ObjectMapper objectMapper;
    @Mock
    PermissionChecker permissionChecker;
    @Mock
    UserContextService userContextService;
    @Mock
    ResourceGuard resourceGuard;

    @InjectMocks
    ResourceAccessService resourceAccessService;

    @BeforeEach
    void adminUser() {
        EasyBiUserDetails admin = new EasyBiUserDetails(
                "user-admin", "admin", "",
                List.of("admin"), List.of(BuiltinRoles.ADMIN_ROLE_ID),
                List.of("dashboard:manage"),
                true, null, true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(admin, null, admin.getAuthorities()));
    }

    @Test
    void adminBypassesDashboardViewWithoutCallingAcl() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-1");
        dashboard.setIsPublished(0);
        dashboard.setPermissionType("private");
        assertDoesNotThrow(() -> resourceAccessService.requireDashboardView(dashboard));
    }

    @Test
    void adminBypassesDatasetViewWithoutCallingAcl() {
        when(resourceGuard.requireDataset("ds-1")).thenReturn(new com.easybi.server.entity.BiDataset());
        assertDoesNotThrow(() -> resourceAccessService.requireDatasetView("ds-1"));
    }
}
