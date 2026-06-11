package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.query.PublishedDashboardQueryService;
import com.easybi.server.service.RequestRateLimiter;
import io.jsonwebtoken.Claims;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.util.List;
import java.util.Map;

/**
 * WebSocket 握手：
 * <ul>
 *   <li>登录用户：HttpOnly Access Cookie（不再接受 URL {@code token=}）</li>
 *   <li>{@code publishToken=} 已发布仪表盘公开链接（无需登录）</li>
 * </ul>
 */
@Component
public class JwtWebSocketHandshakeInterceptor implements HandshakeInterceptor {

    public static final String SESSION_USER_KEY = "user";
    public static final String SESSION_PUBLISH_TOKEN_KEY = "publishToken";
    public static final String SESSION_PUBLIC_DASHBOARD_ID_KEY = "publicDashboardId";

    private static final Logger log = LoggerFactory.getLogger(JwtWebSocketHandshakeInterceptor.class);

    private final JwtTokenProvider jwtTokenProvider;
    private final BiUserMapper userMapper;
    private final BiRoleMapper roleMapper;
    private final PublishedDashboardAccess publishedDashboardAccess;
    private final RolePermissionResolver permissionResolver;
    private final AuthCookieService authCookieService;
    private final ActiveAccessTokenService activeAccessTokenService;
    private final PublishedDashboardQueryService publishedDashboardQueryService;
    private final RequestRateLimiter requestRateLimiter;
    private final ClientIpResolver clientIpResolver;

    public JwtWebSocketHandshakeInterceptor(JwtTokenProvider jwtTokenProvider,
                                            BiUserMapper userMapper,
                                            BiRoleMapper roleMapper,
                                            PublishedDashboardAccess publishedDashboardAccess,
                                            RolePermissionResolver permissionResolver,
                                            AuthCookieService authCookieService,
                                            ActiveAccessTokenService activeAccessTokenService,
                                            PublishedDashboardQueryService publishedDashboardQueryService,
                                            RequestRateLimiter requestRateLimiter,
                                            ClientIpResolver clientIpResolver) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.userMapper = userMapper;
        this.roleMapper = roleMapper;
        this.publishedDashboardAccess = publishedDashboardAccess;
        this.permissionResolver = permissionResolver;
        this.authCookieService = authCookieService;
        this.activeAccessTokenService = activeAccessTokenService;
        this.publishedDashboardQueryService = publishedDashboardQueryService;
        this.requestRateLimiter = requestRateLimiter;
        this.clientIpResolver = clientIpResolver;
    }

    @Override
    public boolean beforeHandshake(ServerHttpRequest request,
                                   ServerHttpResponse response,
                                   WebSocketHandler wsHandler,
                                   Map<String, Object> attributes) {
        if (!(request instanceof ServletServerHttpRequest servletRequest)) {
            return false;
        }
        var httpRequest = servletRequest.getServletRequest();
        String clientIp = clientIpResolver.resolve(httpRequest);
        String publishToken = httpRequest.getParameter("publishToken");
        String rateKey = publishToken != null && !publishToken.isBlank()
                ? clientIp + ":ws:" + publishToken.trim()
                : clientIp + ":ws:auth";
        try {
            requestRateLimiter.checkWsHandshakeAllowed(rateKey);
        } catch (BizException e) {
            log.debug("WebSocket handshake rate limited: {}", rateKey);
            return false;
        }
        String token = authCookieService.readAccessToken(httpRequest).orElse(null);
        if (token != null && !token.isBlank()) {
            return authenticateJwt(token.trim(), attributes);
        }
        if (publishToken != null && !publishToken.isBlank()) {
            return authenticatePublishToken(publishToken.trim(), clientIp, attributes);
        }
        return false;
    }

    private boolean authenticateJwt(String token, Map<String, Object> attributes) {
        try {
            Claims claims = jwtTokenProvider.parseClaims(token);
            if (!jwtTokenProvider.isAccessToken(claims)) {
                return false;
            }
            String userId = claims.get("uid", String.class);
            String jti = claims.get("jti", String.class);
            if (!activeAccessTokenService.isActive(userId, jti)) {
                return false;
            }
            BiUser user = userMapper.selectById(userId);
            if (user == null || !"active".equalsIgnoreCase(user.getStatus())) {
                return false;
            }
            String tokenTenant = claims.get("tenantId", String.class);
            String userTenant = user.getTenantId() != null ? user.getTenantId() : "default";
            if (tokenTenant != null && !tokenTenant.equals(userTenant)) {
                return false;
            }
            var userRoles = roleMapper.findByUserId(userId);
            List<String> roles = userRoles.stream().map(BiRole::getName).toList();
            List<String> roleIds = userRoles.stream().map(BiRole::getId).toList();
            List<String> permissions = permissionResolver.resolveForUser(userId);
            boolean skipRowLevel = roles.stream().anyMatch("admin"::equalsIgnoreCase);
            EasyBiUserDetails userDetails = new EasyBiUserDetails(
                    userId,
                    user.getUsername(),
                    "",
                    roles,
                    roleIds,
                    permissions,
                    true,
                    user.getDataScope(),
                    skipRowLevel,
                    userTenant);
            attributes.put(SESSION_USER_KEY, userDetails);
            return true;
        } catch (Exception e) {
            log.debug("WebSocket JWT handshake rejected: {}", e.toString());
            return false;
        }
    }

    private boolean authenticatePublishToken(String publishToken, String clientIp, Map<String, Object> attributes) {
        try {
            BiDashboard dashboard = publishedDashboardAccess.requireByPublishToken(publishToken, clientIp);
            if (publishedDashboardQueryService.requiresPublishedLogin(dashboard)) {
                log.debug("WebSocket publishToken rejected: requireAuth dashboard {}", dashboard.getId());
                return false;
            }
            attributes.put(SESSION_PUBLISH_TOKEN_KEY, publishToken);
            attributes.put(SESSION_PUBLIC_DASHBOARD_ID_KEY, dashboard.getId());
            return true;
        } catch (BizException e) {
            log.debug("WebSocket publishToken handshake rejected: {}", e.getMessage());
            return false;
        }
    }

    @Override
    public void afterHandshake(ServerHttpRequest request,
                               ServerHttpResponse response,
                               WebSocketHandler wsHandler,
                               Exception exception) {
        // no-op
    }
}
