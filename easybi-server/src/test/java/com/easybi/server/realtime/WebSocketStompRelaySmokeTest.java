package com.easybi.server.realtime;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import java.net.InetSocketAddress;
import java.net.Socket;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * STOMP relay 冒烟：仅当显式启用且 RabbitMQ STOMP 插件可达时运行。
 * 可选 CI job：设置 {@code EASYBI_WS_RELAY_INTEGRATION=true} 并启动 RabbitMQ（见 docs/websocket-relay-runbook.md）。
 */
@EnabledIfEnvironmentVariable(named = "EASYBI_WS_RELAY_INTEGRATION", matches = "true")
class WebSocketStompRelaySmokeTest {

    @Test
    void relayStompPortIsReachable() throws Exception {
        String host = System.getenv().getOrDefault("EASYBI_WS_RELAY_HOST", "127.0.0.1");
        int port = Integer.parseInt(System.getenv().getOrDefault("EASYBI_WS_RELAY_PORT", "61613"));
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), 3000);
            assertTrue(socket.isConnected());
        }
    }
}
