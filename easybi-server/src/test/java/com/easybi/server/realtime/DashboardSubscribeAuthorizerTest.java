package com.easybi.server.realtime;

import com.easybi.common.exception.BizException;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtWebSocketHandshakeInterceptor;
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

@ExtendWith(MockitoExtension.class)
class DashboardSubscribeAuthorizerTest {

    @Mock DashboardAccessPolicy dashboardAccessPolicy;

    DashboardSubscribeAuthorizer authorizer;

    @BeforeEach
    void setUp() {
        authorizer = new DashboardSubscribeAuthorizer(dashboardAccessPolicy);
    }

    @Test
    void allowsPublicSubscribeWhenPublishTokenMatches() {
        Map<String, Object> sessionAttributes = Map.of(
                JwtWebSocketHandshakeInterceptor.SESSION_PUBLISH_TOKEN_KEY, "pub-1");

        assertDoesNotThrow(() -> authorizer.onSubscribe(subscribeEvent(
                DashboardEventPublisher.PUBLIC_TOPIC_PREFIX + "pub-1",
                sessionAttributes)));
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
                true, null, true, "default");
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
                true, null, false, "default");
        Map<String, Object> sessionAttributes = Map.of(
                JwtWebSocketHandshakeInterceptor.SESSION_USER_KEY, user);
        doThrow(new BizException(403, "Forbidden"))
                .when(dashboardAccessPolicy).requireView("dash-1");

        assertThrows(AccessDeniedException.class, () -> authorizer.onSubscribe(subscribeEvent(
                DashboardEventPublisher.TOPIC_PREFIX + "dash-1",
                sessionAttributes)));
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
