package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.query.PublishedDashboardQueryService;
import com.easybi.server.service.RequestRateLimiter;
import io.jsonwebtoken.Claims;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.util.Map;

/**
 * WebSocket 握手：
 * <ul>
 *   <li>登录用户：HttpOnly Access Cookie（不再接受 URL {@code token=}）</li>
 *   <li>{@code publishToken=} 已发布仪表盘公开链接（可与 JWT 同时出现，供公开 topic 订阅）</li>
 * </ul>
 */
@Component
public class JwtWebSocketHandshakeInterceptor implements HandshakeInterceptor {

    public static final String SESSION_USER_KEY = "user";
    public static final String SESSION_PUBLISH_TOKEN_KEY = "publishToken";
    public static final String SESSION_PUBLIC_DASHBOARD_ID_KEY = "publicDashboardId";
    public static final String SESSION_CLIENT_IP_KEY = "clientIp";

    private static final Logger log = LoggerFactory.getLogger(JwtWebSocketHandshakeInterceptor.class);

    private final JwtTokenProvider jwtTokenProvider;
    private final LiveSessionAuthorityService liveSessionAuthorityService;
    private final PublishedDashboardAccess publishedDashboardAccess;
    private final AuthCookieService authCookieService;
    private final ActiveAccessTokenService activeAccessTokenService;
    private final PublishedDashboardQueryService publishedDashboardQueryService;
    private final RequestRateLimiter requestRateLimiter;
    private final ClientIpResolver clientIpResolver;

    public JwtWebSocketHandshakeInterceptor(JwtTokenProvider jwtTokenProvider,
                                            LiveSessionAuthorityService liveSessionAuthorityService,
                                            PublishedDashboardAccess publishedDashboardAccess,
                                            AuthCookieService authCookieService,
                                            ActiveAccessTokenService activeAccessTokenService,
                                            PublishedDashboardQueryService publishedDashboardQueryService,
                                            RequestRateLimiter requestRateLimiter,
                                            ClientIpResolver clientIpResolver) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.liveSessionAuthorityService = liveSessionAuthorityService;
        this.publishedDashboardAccess = publishedDashboardAccess;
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
        attributes.put(SESSION_CLIENT_IP_KEY, clientIp);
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
        String publishTokenParam = publishToken != null && !publishToken.isBlank() ? publishToken.trim() : null;
        String token = authCookieService.readAccessToken(httpRequest).orElse(null);
        if (token != null && !token.isBlank()) {
            if (!authenticateJwt(token.trim(), attributes)) {
                return false;
            }
            if (publishTokenParam != null) {
                return attachPublishToken(publishTokenParam, clientIp, httpRequest, attributes);
            }
            return true;
        }
        if (publishTokenParam != null) {
            return attachPublishToken(publishTokenParam, clientIp, httpRequest, attributes);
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
            EasyBiUserDetails userDetails = liveSessionAuthorityService.resolveAuthenticationDetails(userId);
            attributes.put(SESSION_USER_KEY, userDetails);
            return true;
        } catch (BizException e) {
            log.debug("WebSocket JWT handshake rejected: {}", e.getMessage());
            return false;
        } catch (Exception e) {
            log.debug("WebSocket JWT handshake rejected: {}", e.toString());
            return false;
        }
    }

    private boolean attachPublishToken(
            String publishToken,
            String clientIp,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            Map<String, Object> attributes) {
        try {
            BiDashboard dashboard = publishedDashboardAccess.requireByPublishToken(publishToken, clientIp);
            PublishedDashboardRequestContext.bind(httpRequest, dashboard.getId());
            Object userObj = attributes.get(SESSION_USER_KEY);
            if (userObj instanceof EasyBiUserDetails user) {
                runAs(user, () -> publishedDashboardQueryService.requirePublishedMetadataAccess(dashboard));
            } else {
                publishedDashboardQueryService.requirePublishedMetadataAccess(dashboard);
            }
            attributes.put(SESSION_PUBLISH_TOKEN_KEY, publishToken);
            attributes.put(SESSION_PUBLIC_DASHBOARD_ID_KEY, dashboard.getId());
            return true;
        } catch (BizException e) {
            log.debug("WebSocket publishToken handshake rejected: {}", e.getMessage());
            return false;
        }
    }

    private static void runAs(EasyBiUserDetails user, Runnable action) {
        var auth = new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());
        SecurityContextHolder.getContext().setAuthentication(auth);
        try {
            action.run();
        } finally {
            SecurityContextHolder.clearContext();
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
