package com.easybi.server.realtime;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.ActiveAccessTokenService;
import com.easybi.server.security.AuthCookieService;
import com.easybi.server.security.ClientIpResolver;
import com.easybi.server.security.JwtTokenProvider;
import com.easybi.server.security.JwtWebSocketHandshakeInterceptor;
import com.easybi.server.security.RolePermissionResolver;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.RequestRateLimiter;
import com.easybi.server.service.query.PublishedDashboardQueryService;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.socket.WebSocketHandler;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtWebSocketHandshakeInterceptorTest {

    private static final String VALID_PUBLISH_TOKEN = "01234567890123456789012345678901";

    @Mock JwtTokenProvider jwtTokenProvider;
    @Mock BiUserMapper userMapper;
    @Mock BiRoleMapper roleMapper;
    @Mock PublishedDashboardAccess publishedDashboardAccess;
    @Mock RolePermissionResolver permissionResolver;
    @Mock AuthCookieService authCookieService;
    @Mock ActiveAccessTokenService activeAccessTokenService;
    @Mock PublishedDashboardQueryService publishedDashboardQueryService;
    @Mock RequestRateLimiter requestRateLimiter;
    @Mock ClientIpResolver clientIpResolver;

    JwtWebSocketHandshakeInterceptor interceptor;
    WebSocketHandler wsHandler = mock(WebSocketHandler.class);
    ServerHttpResponse response = mock(ServerHttpResponse.class);

    @BeforeEach
    void setUp() {
        interceptor = new JwtWebSocketHandshakeInterceptor(
                jwtTokenProvider,
                userMapper,
                roleMapper,
                publishedDashboardAccess,
                permissionResolver,
                authCookieService,
                activeAccessTokenService,
                publishedDashboardQueryService,
                requestRateLimiter,
                clientIpResolver);
    }

    @Test
    void rejectsWhenRateLimited() {
        MockHttpServletRequest servletRequest = new MockHttpServletRequest();
        servletRequest.addParameter("publishToken", VALID_PUBLISH_TOKEN);
        ServerHttpRequest request = new ServletServerHttpRequest(servletRequest);
        Map<String, Object> attributes = new HashMap<>();

        when(clientIpResolver.resolve(any(HttpServletRequest.class))).thenReturn("127.0.0.1");
        doThrow(new BizException(429, "Too many requests"))
                .when(requestRateLimiter).checkWsHandshakeAllowed("127.0.0.1:ws:" + VALID_PUBLISH_TOKEN);

        assertFalse(interceptor.beforeHandshake(request, response, wsHandler, attributes));
    }

    @Test
    void acceptsAnonymousPublishTokenWhenAuthNotRequired() {
        MockHttpServletRequest servletRequest = new MockHttpServletRequest();
        servletRequest.addParameter("publishToken", VALID_PUBLISH_TOKEN);
        ServerHttpRequest request = new ServletServerHttpRequest(servletRequest);
        Map<String, Object> attributes = new HashMap<>();

        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-1");
        dashboard.setPublishConfig("{\"requireAuth\":false}");

        when(clientIpResolver.resolve(any(HttpServletRequest.class))).thenReturn("127.0.0.1");
        when(authCookieService.readAccessToken(any(HttpServletRequest.class))).thenReturn(Optional.empty());
        when(publishedDashboardAccess.requireByPublishToken(VALID_PUBLISH_TOKEN, "127.0.0.1")).thenReturn(dashboard);
        when(publishedDashboardQueryService.requiresPublishedLogin(dashboard)).thenReturn(false);

        assertTrue(interceptor.beforeHandshake(request, response, wsHandler, attributes));
        assertTrue(attributes.containsKey(JwtWebSocketHandshakeInterceptor.SESSION_PUBLISH_TOKEN_KEY));
    }

    @Test
    void rejectsPublishTokenWhenRequireAuthEnabled() {
        MockHttpServletRequest servletRequest = new MockHttpServletRequest();
        servletRequest.addParameter("publishToken", VALID_PUBLISH_TOKEN);
        ServerHttpRequest request = new ServletServerHttpRequest(servletRequest);
        Map<String, Object> attributes = new HashMap<>();

        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-1");
        dashboard.setPublishConfig("{\"requireAuth\":true}");

        when(clientIpResolver.resolve(any(HttpServletRequest.class))).thenReturn("127.0.0.1");
        when(authCookieService.readAccessToken(any(HttpServletRequest.class))).thenReturn(Optional.empty());
        when(publishedDashboardAccess.requireByPublishToken(VALID_PUBLISH_TOKEN, "127.0.0.1")).thenReturn(dashboard);
        when(publishedDashboardQueryService.requiresPublishedLogin(dashboard)).thenReturn(true);

        assertFalse(interceptor.beforeHandshake(request, response, wsHandler, attributes));
    }

    @Test
    void rejectsWhenNoCredentials() {
        MockHttpServletRequest servletRequest = new MockHttpServletRequest();
        ServerHttpRequest request = new ServletServerHttpRequest(servletRequest);
        Map<String, Object> attributes = new HashMap<>();

        when(clientIpResolver.resolve(any(HttpServletRequest.class))).thenReturn("127.0.0.1");
        when(authCookieService.readAccessToken(any(HttpServletRequest.class))).thenReturn(Optional.empty());

        assertFalse(interceptor.beforeHandshake(request, response, wsHandler, attributes));
    }
}
