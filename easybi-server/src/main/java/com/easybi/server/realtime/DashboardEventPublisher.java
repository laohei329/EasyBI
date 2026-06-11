package com.easybi.server.realtime;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;

/** 仪表盘变更 WebSocket 广播（P4-301 / 公开页 publishToken 主题）。 */
@Service
public class DashboardEventPublisher {

    public static final String TOPIC_PREFIX = "/topic/dashboard/";
    public static final String PUBLIC_TOPIC_PREFIX = "/topic/public/dashboard/";

    private final SimpMessagingTemplate messagingTemplate;

    public DashboardEventPublisher(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    public void publishUpdated(String dashboardId,
                               int version,
                               String trigger,
                               String actorUserId,
                               String actorUsername,
                               String publishToken) {
        if (dashboardId == null || dashboardId.isBlank()) {
            return;
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "DASHBOARD_UPDATED");
        payload.put("dashboardId", dashboardId);
        payload.put("version", version);
        payload.put("trigger", trigger != null ? trigger : "update");
        if (actorUserId != null && !actorUserId.isBlank()) {
            payload.put("actorUserId", actorUserId);
        }
        if (actorUsername != null && !actorUsername.isBlank()) {
            payload.put("actorUsername", actorUsername);
        }
        messagingTemplate.convertAndSend(TOPIC_PREFIX + dashboardId, payload);
        if (publishToken != null && !publishToken.isBlank()) {
            messagingTemplate.convertAndSend(PUBLIC_TOPIC_PREFIX + publishToken.trim(), payload);
        }
    }
}
