package com.easybi.server.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * WebSocket STOMP 配置。默认进程内 Simple Broker；生产多实例可启用 relay（§22.2）。
 */
@ConfigurationProperties(prefix = "easybi.websocket")
public record WebSocketProperties(
        Relay relay
) {
    public WebSocketProperties {
        if (relay == null) {
            relay = new Relay(false, "127.0.0.1", 61613, "guest", "guest");
        }
    }

    public record Relay(
            boolean enabled,
            String host,
            int port,
            String login,
            String passcode
    ) {
        public Relay {
            if (host == null || host.isBlank()) {
                host = "127.0.0.1";
            }
            if (port <= 0) {
                port = 61613;
            }
            if (login == null) {
                login = "guest";
            }
            if (passcode == null) {
                passcode = "guest";
            }
        }
    }
}
