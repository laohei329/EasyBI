package com.easybi.server.realtime;

import com.easybi.server.config.WebProperties;
import com.easybi.server.config.WebSocketProperties;
import com.easybi.server.security.JwtWebSocketHandshakeInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtWebSocketHandshakeInterceptor handshakeInterceptor;
    private final WebProperties webProperties;
    private final WebSocketProperties webSocketProperties;

    public WebSocketConfig(JwtWebSocketHandshakeInterceptor handshakeInterceptor,
                           WebProperties webProperties,
                           WebSocketProperties webSocketProperties) {
        this.handshakeInterceptor = handshakeInterceptor;
        this.webProperties = webProperties;
        this.webSocketProperties = webSocketProperties;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        String[] patterns = webProperties.effectiveCorsOrigins().toArray(String[]::new);
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns(patterns)
                .addInterceptors(handshakeInterceptor)
                .withSockJS();
        /** 浏览器原生 WebSocket + STOMP（无 SockJS，避免 dev 控制台 unload/ws 告警） */
        registry.addEndpoint("/ws-stomp")
                .setAllowedOriginPatterns(patterns)
                .addInterceptors(handshakeInterceptor);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        WebSocketProperties.Relay relay = webSocketProperties.relay();
        if (relay.enabled()) {
            registry.enableStompBrokerRelay("/topic")
                    .setRelayHost(relay.host())
                    .setRelayPort(relay.port())
                    .setSystemLogin(relay.login())
                    .setSystemPasscode(relay.passcode())
                    .setClientLogin(relay.login())
                    .setClientPasscode(relay.passcode());
        } else {
            registry.enableSimpleBroker("/topic");
        }
        registry.setApplicationDestinationPrefixes("/app");
    }
}
