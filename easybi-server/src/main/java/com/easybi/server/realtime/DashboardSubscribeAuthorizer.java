package com.easybi.server.realtime;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtWebSocketHandshakeInterceptor;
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

    public DashboardSubscribeAuthorizer(DashboardAccessPolicy dashboardAccessPolicy,
                                        PublishedDashboardAccess publishedDashboardAccess,
                                        PublishedDashboardQueryService publishedDashboardQueryService) {
        this.dashboardAccessPolicy = dashboardAccessPolicy;
        this.publishedDashboardAccess = publishedDashboardAccess;
        this.publishedDashboardQueryService = publishedDashboardQueryService;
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
        runAs(user, () -> {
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
        BiDashboard dashboard = publishedDashboardAccess.requireByPublishToken(publishToken);
        Object userObj = sessionAttributes.get(JwtWebSocketHandshakeInterceptor.SESSION_USER_KEY);
        if (userObj instanceof EasyBiUserDetails user) {
            runAs(user, () -> requirePublishedMetadataAccess(dashboard));
        } else {
            requirePublishedMetadataAccess(dashboard);
        }
    }

    private void requirePublishedMetadataAccess(BiDashboard dashboard) {
        try {
            publishedDashboardQueryService.requirePublishedMetadataAccess(dashboard);
        } catch (BizException e) {
            throw new AccessDeniedException("Forbidden", e);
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
