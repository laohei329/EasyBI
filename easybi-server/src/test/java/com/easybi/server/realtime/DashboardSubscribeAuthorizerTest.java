package com.easybi.server.realtime;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtWebSocketHandshakeInterceptor;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.query.PublishedDashboardQueryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.GenericMessage;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardSubscribeAuthorizerTest {

    @Mock DashboardAccessPolicy dashboardAccessPolicy;
    @Mock PublishedDashboardAccess publishedDashboardAccess;
    @Mock PublishedDashboardQueryService publishedDashboardQueryService;

    DashboardSubscribeAuthorizer authorizer;

    @BeforeEach
    void setUp() {
        authorizer = new DashboardSubscribeAuthorizer(
                dashboardAccessPolicy, publishedDashboardAccess, publishedDashboardQueryService);
    }

    @Test
    void allowsPublicSubscribeWhenPublishTokenMatchesAndMetadataAccessPasses() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-1");
        when(publishedDashboardAccess.requireByPublishToken("pub-1")).thenReturn(dashboard);
        Map<String, Object> sessionAttributes = Map.of(
                JwtWebSocketHandshakeInterceptor.SESSION_PUBLISH_TOKEN_KEY, "pub-1");

        assertDoesNotThrow(() -> authorizer.onSubscribe(subscribeEvent(
                DashboardEventPublisher.PUBLIC_TOPIC_PREFIX + "pub-1",
                sessionAttributes)));

        verify(publishedDashboardQueryService).requirePublishedMetadataAccess(dashboard);
    }

    @Test
    void rejectsPublicSubscribeWhenPublishTokenMismatch() {
        Map<String, Object> sessionAttributes = Map.of(
                JwtWebSocketHandshakeInterceptor.SESSION_PUBLISH_TOKEN_KEY, "other");

        assertThrows(AccessDeniedException.class, () -> authorizer.onSubscribe(subscribeEvent(
                DashboardEventPublisher.PUBLIC_TOPIC_PREFIX + "pub-1",
                sessionAttributes)));
    }

    @Test
    void rejectsPublicSubscribeWhenMetadataAccessFails() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-1");
        when(publishedDashboardAccess.requireByPublishToken("pub-1")).thenReturn(dashboard);
        doThrow(new BizException(403, "Access denied by resource ACL"))
                .when(publishedDashboardQueryService).requirePublishedMetadataAccess(dashboard);
        Map<String, Object> sessionAttributes = Map.of(
                JwtWebSocketHandshakeInterceptor.SESSION_PUBLISH_TOKEN_KEY, "pub-1");

        assertThrows(AccessDeniedException.class, () -> authorizer.onSubscribe(subscribeEvent(
                DashboardEventPublisher.PUBLIC_TOPIC_PREFIX + "pub-1",
                sessionAttributes)));
    }

    @Test
    void rejectsDashboardSubscribeWithoutUser() {
        assertThrows(AccessDeniedException.class, () -> authorizer.onSubscribe(subscribeEvent(
                DashboardEventPublisher.TOPIC_PREFIX + "dash-1",
                new HashMap<>())));
    }

    @Test
    void delegatesDashboardSubscribeToAccessPolicy() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("dashboard:view"),
                true, null, true);
        Map<String, Object> sessionAttributes = Map.of(
                JwtWebSocketHandshakeInterceptor.SESSION_USER_KEY, user);

        authorizer.onSubscribe(subscribeEvent(
                DashboardEventPublisher.TOPIC_PREFIX + "dash-1",
                sessionAttributes));

        verify(dashboardAccessPolicy).requireView("dash-1");
    }

    @Test
    void rejectsDashboardSubscribeWhenAccessPolicyFails() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "viewer", "",
                List.of("viewer"), List.of("role-viewer"),
                List.of("dashboard:view"),
                true, null, false);
        Map<String, Object> sessionAttributes = Map.of(
                JwtWebSocketHandshakeInterceptor.SESSION_USER_KEY, user);
        doThrow(new BizException(403, "Forbidden"))
                .when(dashboardAccessPolicy).requireView("dash-1");

        assertThrows(AccessDeniedException.class, () -> authorizer.onSubscribe(subscribeEvent(
                DashboardEventPublisher.TOPIC_PREFIX + "dash-1",
                sessionAttributes)));
    }

    @Test
    void allowsPublicSubscribeWhenAuthenticatedUserHasMatchingPublishToken() {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-1");
        when(publishedDashboardAccess.requireByPublishToken("pub-1")).thenReturn(dashboard);
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "viewer", "",
                List.of("viewer"), List.of("role-viewer"),
                List.of("dashboard:view"),
                true, null, false);
        Map<String, Object> sessionAttributes = Map.of(
                JwtWebSocketHandshakeInterceptor.SESSION_PUBLISH_TOKEN_KEY, "pub-1",
                JwtWebSocketHandshakeInterceptor.SESSION_USER_KEY, user);

        assertDoesNotThrow(() -> authorizer.onSubscribe(subscribeEvent(
                DashboardEventPublisher.PUBLIC_TOPIC_PREFIX + "pub-1",
                sessionAttributes)));

        verify(publishedDashboardQueryService).requirePublishedMetadataAccess(dashboard);
    }

    private static SessionSubscribeEvent subscribeEvent(String destination, Map<String, Object> sessionAttributes) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination(destination);
        accessor.setSessionAttributes(sessionAttributes);
        accessor.setLeaveMutable(true);
        Message<byte[]> message = new GenericMessage<>(new byte[0], accessor.getMessageHeaders());
        return new SessionSubscribeEvent(new Object(), message);
    }
}
