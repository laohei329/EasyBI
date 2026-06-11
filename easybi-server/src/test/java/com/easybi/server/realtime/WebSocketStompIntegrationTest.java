package com.easybi.server.realtime;

import com.easybi.server.config.WebProperties;
import com.easybi.server.config.WebSocketProperties;
import com.easybi.server.config.WebSocketSecurityConfig;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.ActiveAccessTokenService;
import com.easybi.server.security.AuthCookieService;
import com.easybi.server.security.ClientIpResolver;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.JwtTokenProvider;
import com.easybi.server.security.JwtWebSocketHandshakeInterceptor;
import com.easybi.server.security.RolePermissionResolver;
import com.easybi.server.service.PublishedDashboardAccess;
import com.easybi.server.service.RequestRateLimiter;
import com.easybi.server.service.query.PublishedDashboardQueryService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;
import org.springframework.boot.autoconfigure.data.redis.RedisAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;
import org.springframework.web.socket.sockjs.client.SockJsClient;
import org.springframework.web.socket.sockjs.client.WebSocketTransport;

import java.lang.reflect.Type;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/**
 * WebSocket STOMP 冒烟：SockJS 握手 + 公开盘 topic 订阅。
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        classes = WebSocketStompIntegrationTest.TestApplication.class)
class WebSocketStompIntegrationTest {

    @Configuration
    @EnableAutoConfiguration(exclude = {DataSourceAutoConfiguration.class, RedisAutoConfiguration.class})
    @Import({
            WebSocketConfig.class,
            WebSocketSecurityConfig.class,
            DashboardSubscribeAuthorizer.class,
            JwtWebSocketHandshakeInterceptor.class
    })
    static class TestApplication {
        @Bean
        WebProperties webProperties() {
            return new WebProperties(List.of("*"), List.of(), List.of());
        }

        @Bean
        WebSocketProperties webSocketProperties() {
            return new WebSocketProperties(null);
        }
    }

    @LocalServerPort
    int port;

    @MockBean
    JwtTokenProvider jwtTokenProvider;
    @MockBean
    BiUserMapper userMapper;
    @MockBean
    BiRoleMapper roleMapper;
    @MockBean
    PublishedDashboardAccess publishedDashboardAccess;
    @MockBean
    RolePermissionResolver permissionResolver;
    @MockBean
    AuthCookieService authCookieService;
    @MockBean
    ActiveAccessTokenService activeAccessTokenService;
    @MockBean
    PublishedDashboardQueryService publishedDashboardQueryService;
    @MockBean
    RequestRateLimiter requestRateLimiter;
    @MockBean
    ClientIpResolver clientIpResolver;
    @MockBean
    DashboardAccessPolicy dashboardAccessPolicy;

    WebSocketStompClient stompClient;

    @BeforeEach
    void setUp() {
        stompClient = new WebSocketStompClient(new SockJsClient(
                List.of(new WebSocketTransport(new StandardWebSocketClient()))));
    }

    @AfterEach
    void tearDown() {
        if (stompClient != null) {
            stompClient.stop();
        }
    }

    private static final String VALID_PUBLISH_TOKEN = "01234567890123456789012345678901";

    @Test
    void publicDashboardTopicSubscribe_succeedsWithPublishTokenHandshake() throws Exception {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId("dash-1");
        dashboard.setPublishConfig("{\"requireAuth\":false}");
        when(clientIpResolver.resolve(any())).thenReturn("127.0.0.1");
        when(publishedDashboardAccess.requireByPublishToken(VALID_PUBLISH_TOKEN, "127.0.0.1")).thenReturn(dashboard);
        when(publishedDashboardQueryService.requiresPublishedLogin(dashboard)).thenReturn(false);

        CompletableFuture<Throwable> subscribeError = new CompletableFuture<>();
        StompSession session = stompClient.connectAsync(
                "http://localhost:" + port + "/ws?publishToken=" + VALID_PUBLISH_TOKEN,
                new StompSessionHandlerAdapter() {
                    @Override
                    public void handleTransportError(StompSession s, Throwable exception) {
                        subscribeError.completeExceptionally(exception);
                    }

                    @Override
                    public void handleException(
                            StompSession s,
                            StompCommand command,
                            StompHeaders headers,
                            byte[] payload,
                            Throwable exception) {
                        subscribeError.completeExceptionally(exception);
                    }
                }).get(15, TimeUnit.SECONDS);

        session.subscribe("/topic/public/dashboard/" + VALID_PUBLISH_TOKEN, new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return byte[].class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
            }
        });

        assertThrows(java.util.concurrent.TimeoutException.class,
                () -> subscribeError.get(500, TimeUnit.MILLISECONDS));

        session.disconnect();
    }
}
