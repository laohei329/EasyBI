# WebSocket STOMP Relay 运维手册

> 适用：`easybi.websocket.relay.enabled=true` 多实例部署。单节点 dev 继续使用进程内 Simple Broker。

## 前置条件

- 至少 2 个 `easybi-server` 实例，共享同一 MySQL 元库与 Redis（QueryCache + 限流）
- STOMP relay 后端：**RabbitMQ**（推荐，内置 STOMP 插件）或兼容 STOMP 的 broker
- Nginx / 网关允许 WebSocket 升级；SockJS 降级路径需 sticky session（可选）

## 配置示例

```yaml
# application-prod.yml 或环境变量
easybi:
  websocket:
    relay:
      enabled: true
      host: ${STOMP_RELAY_HOST:rabbitmq}
      port: ${STOMP_RELAY_PORT:61613}
      login: ${STOMP_RELAY_LOGIN:guest}
      passcode: ${STOMP_RELAY_PASSCODE:guest}
```

代码路径：`WebSocketConfig.configureMessageBroker` — `relay.enabled()` 为 true 时调用 `enableStompBrokerRelay("/topic")`。

## RabbitMQ 快速验证

```bash
rabbitmq-plugins enable rabbitmq_stomp
```

确认 61613 可连；管理台可见各 `easybi-server` 实例的 STOMP 连接。

## 冒烟清单

1. 实例 A、B 均启动且 `relay.enabled=true`
2. 浏览器订阅 `/topic/dashboard/{id}`（设计器或查看器）
3. 在实例 A 上保存仪表盘 → 订阅客户端收到 `DASHBOARD_UPDATED`（连在 B 上的 SockJS 亦应收到）
4. 公开链接：`/topic/public/dashboard/{publishToken}` 同样跨实例

## 降级

| 场景 | 行为 |
|------|------|
| `relay.enabled=false`（默认） | `enableSimpleBroker("/topic")`，仅单 JVM 内广播 |
| relay 不可用 | 应告警；可临时回滚为单实例 + simple broker |

## 相关代码

- `WebSocketProperties` — relay 开关与 host/port
- `DashboardEventPublisher` — 仍使用 `SimpMessagingTemplate.convertAndSend`
- `JwtWebSocketHandshakeInterceptor` — 握手鉴权在应用层

## CI 说明

- **Simple Broker**：`WebSocketStompIntegrationTest` 随 `build` job（`mvn verify`）运行。
- **STOMP Relay**：`.github/workflows/ci.yml` 含 opt-in `ws-relay` job（`continue-on-error: true`），启动 RabbitMQ 并启用 STOMP 插件后运行 `WebSocketStompRelaySmokeTest`（TCP 61613 探测）。
- 本地 relay 冒烟：设置 `EASYBI_WS_RELAY_INTEGRATION=true`，确保 `61613` 可达（见上文 RabbitMQ 验证）。
