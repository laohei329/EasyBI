package com.easybi.server.security;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PermissionCheckerLivePermissionsTest {

    @Mock
    LiveSessionAuthorityService liveSessionAuthorityService;

    PermissionChecker checker;

    @BeforeEach
    void setUp() {
        checker = new PermissionChecker(liveSessionAuthorityService);
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "admin", "", List.of("admin"), List.of("role-admin"),
                List.of("stale:view"), true, null, true, "default");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
        MockHttpServletRequest request = new MockHttpServletRequest();
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void hasPermissionUsesLiveDbPermissionsNotSecurityContextSnapshot() {
        when(liveSessionAuthorityService.resolveLivePermissions("user-1"))
                .thenReturn(List.of("dashboard:manage"));

        assertTrue(checker.hasPermission("dashboard:view"));
        assertFalse(checker.hasPermission("audit:view"));
    }

    @Test
    void cachesLivePermissionsPerRequest() {
        when(liveSessionAuthorityService.resolveLivePermissions("user-1"))
                .thenReturn(List.of("dashboard:view"));

        checker.hasPermission("dashboard:view");
        checker.hasPermission("dashboard:view");

        verify(liveSessionAuthorityService, times(1)).resolveLivePermissions("user-1");
    }
}
