package com.easybi.server.realtime;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtWebSocketHandshakeInterceptor;
import com.easybi.server.security.LiveSessionAuthorityService;
import com.easybi.server.security.PublishedDashboardRequestContext;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.query.PublishedDashboardQueryService;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;

import java.util.Map;

/**
 * 订阅校验：
 * <ul>
 *   <li>{@code /topic/dashboard/{id}} — JWT 用户 + ACL</li>
 *   <li>{@code /topic/public/dashboard/{publishToken}} — 公开链接 WS（握手与订阅均校验 metadata ACL）</li>
 * </ul>
 */
@Component
public class DashboardSubscribeAuthorizer {

    private final DashboardAccessPolicy dashboardAccessPolicy;
    private final PublishedDashboardAccess publishedDashboardAccess;
    private final PublishedDashboardQueryService publishedDashboardQueryService;
    private final LiveSessionAuthorityService liveSessionAuthorityService;

    public DashboardSubscribeAuthorizer(DashboardAccessPolicy dashboardAccessPolicy,
                                        PublishedDashboardAccess publishedDashboardAccess,
                                        PublishedDashboardQueryService publishedDashboardQueryService,
                                        LiveSessionAuthorityService liveSessionAuthorityService) {
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.publishedDashboardAccess = publishedDashboardAccess;
        this.publishedDashboardQueryService = publishedDashboardQueryService;
        this.liveSessionAuthorityService = liveSessionAuthorityService;
    }

    @EventListener
    public void onSubscribe(SessionSubscribeEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String destination = accessor.getDestination();
        if (destination == null) {
            return;
        }
        Map<String, Object> sessionAttributes = accessor.getSessionAttributes();
        if (sessionAttributes == null) {
            throw new AccessDeniedException("Unauthorized");
        }
        if (destination.startsWith(DashboardEventPublisher.PUBLIC_TOPIC_PREFIX)) {
            String publishToken = destination.substring(DashboardEventPublisher.PUBLIC_TOPIC_PREFIX.length());
            authorizePublicSubscribe(sessionAttributes, publishToken);
            return;
        }
        if (!destination.startsWith(DashboardEventPublisher.TOPIC_PREFIX)) {
            return;
        }
        String dashboardId = destination.substring(DashboardEventPublisher.TOPIC_PREFIX.length());
        if (dashboardId.isBlank()) {
            throw new AccessDeniedException("Invalid dashboard topic");
        }
        Object userObj = sessionAttributes.get(JwtWebSocketHandshakeInterceptor.SESSION_USER_KEY);
        if (!(userObj instanceof EasyBiUserDetails user)) {
            throw new AccessDeniedException("Unauthorized");
        }
        EasyBiUserDetails liveUser = resolveLiveUser(user.getUserId());
        runAs(liveUser, () -> {
            try {
                dashboardAccessPolicy.requireView(dashboardId);
            } catch (BizException e) {
                throw new AccessDeniedException("Forbidden", e);
            }
        });
    }

    private void authorizePublicSubscribe(Map<String, Object> sessionAttributes, String publishToken) {
        if (publishToken == null || publishToken.isBlank()) {
            throw new AccessDeniedException("Invalid public dashboard topic");
        }
        Object sessionToken = sessionAttributes.get(JwtWebSocketHandshakeInterceptor.SESSION_PUBLISH_TOKEN_KEY);
        if (sessionToken == null || !publishToken.equals(sessionToken.toString())) {
            throw new AccessDeniedException("Forbidden");
        }
        BiDashboard dashboard = publishedDashboardAccess.requireByPublishToken(
                publishToken, resolveClientIp(sessionAttributes));
        String dashboardId = resolvePublicDashboardId(sessionAttributes, dashboard);
        Object userObj = sessionAttributes.get(JwtWebSocketHandshakeInterceptor.SESSION_USER_KEY);
        if (userObj instanceof EasyBiUserDetails user) {
            EasyBiUserDetails liveUser = resolveLiveUser(user.getUserId());
            runAs(liveUser, () -> requirePublishedMetadataAccess(dashboard, dashboardId));
        } else {
            requirePublishedMetadataAccess(dashboard, dashboardId);
        }
    }

    private static String resolvePublicDashboardId(Map<String, Object> sessionAttributes, BiDashboard dashboard) {
        Object fromSession = sessionAttributes.get(JwtWebSocketHandshakeInterceptor.SESSION_PUBLIC_DASHBOARD_ID_KEY);
        if (fromSession != null && !fromSession.toString().isBlank()) {
            return fromSession.toString().trim();
        }
        return dashboard.getId();
    }

    private static String resolveClientIp(Map<String, Object> sessionAttributes) {
        Object fromSession = sessionAttributes.get(JwtWebSocketHandshakeInterceptor.SESSION_CLIENT_IP_KEY);
        if (fromSession == null || fromSession.toString().isBlank()) {
            return null;
        }
        return fromSession.toString().trim();
    }

    private EasyBiUserDetails resolveLiveUser(String userId) {
        try {
            return liveSessionAuthorityService.resolveAuthenticationDetails(userId);
        } catch (BizException e) {
            throw new AccessDeniedException("Forbidden", e);
        }
    }

    private void requirePublishedMetadataAccess(BiDashboard dashboard, String dashboardId) {
        PublishedDashboardRequestContext.bindThread(dashboardId);
        try {
            publishedDashboardQueryService.requirePublishedMetadataAccess(dashboard);
        } catch (BizException e) {
            throw new AccessDeniedException("Forbidden", e);
        } finally {
            PublishedDashboardRequestContext.clearThread();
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
}
