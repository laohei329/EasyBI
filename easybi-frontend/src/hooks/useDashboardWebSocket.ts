/**
 * 订阅仪表盘 STOMP 主题，收到 DASHBOARD_UPDATED 时回调。
 * 登录态通过 Cookie 握手；公开页使用 publishToken。
 * 连接后端原生 STOMP 端点 /ws-stomp（非 SockJS）。
 */
import { Client, type IMessage } from '@stomp/stompjs';
import { useEffect, useRef } from 'react';

/** 与后端 WebSocketConfig 中 registerStompEndpoints 的原生端点一致 */
export const STOMP_NATIVE_ENDPOINT = '/ws-stomp';

export type DashboardWsEvent = {
  type: string;
  dashboardId: string;
  version?: number;
  trigger?: string;
  actorUserId?: string;
  actorUsername?: string;
};

export function dashboardUpdateMessage(event: DashboardWsEvent): string {
  const who = event.actorUsername ? `${event.actorUsername} ` : '';
  const ver = event.version != null ? `（v${event.version}）` : '';
  return `${who}更新了仪表盘${ver}`;
}

export type UseDashboardWebSocketOptions = {
  dashboardId?: string;
  publishToken?: string;
  /** 已登录订阅（Cookie 随 WebSocket 握手发送） */
  authenticated?: boolean;
  /** 为 false 时不建立连接（公开页未登录时应关闭） */
  enabled?: boolean;
  currentUsername?: string;
  onUpdated: (event: DashboardWsEvent) => void;
};

function parseEvent(message: IMessage): DashboardWsEvent | null {
  try {
    return JSON.parse(message.body) as DashboardWsEvent;
  } catch {
    return null;
  }
}

export function wsUrl(publishToken?: string, authenticated?: boolean): string | null {
  if (publishToken) {
    return `${STOMP_NATIVE_ENDPOINT}?publishToken=${encodeURIComponent(publishToken)}`;
  }
  if (authenticated) {
    return STOMP_NATIVE_ENDPOINT;
  }
  return null;
}

export function stompWebSocketUrl(httpPath: string): string {
  const protocol = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = typeof window !== 'undefined' ? window.location.host : 'localhost';
  const path = httpPath.startsWith('/') ? httpPath : `/${httpPath}`;
  return `${protocol}//${host}${path}`;
}

export function createStompWebSocket(httpPath: string): WebSocket {
  return new WebSocket(stompWebSocketUrl(httpPath));
}

export function resolveDashboardTopic(dashboardId?: string, publishToken?: string): string | null {
  if (publishToken) {
    return `/topic/public/dashboard/${publishToken}`;
  }
  if (dashboardId) {
    return `/topic/dashboard/${dashboardId}`;
  }
  return null;
}

export function parseDashboardWsEvent(body: string): DashboardWsEvent | null {
  return parseEvent({ body } as IMessage);
}

export function useDashboardWebSocket(options: UseDashboardWebSocketOptions) {
  const {
    dashboardId,
    publishToken,
    authenticated,
    enabled = true,
    currentUsername,
    onUpdated,
  } = options;
  const onUpdatedRef = useRef(onUpdated);
  onUpdatedRef.current = onUpdated;
  const subscriptionRef = useRef<{ unsubscribe: () => void } | null>(null);

  useEffect(() => {
    if (!enabled) return undefined;

    const url = wsUrl(publishToken, authenticated);
    if (!url) return undefined;

    const topic = resolveDashboardTopic(dashboardId, publishToken);
    if (!topic) return undefined;

    const client = new Client({
      webSocketFactory: () => createStompWebSocket(url),
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        subscriptionRef.current?.unsubscribe();
        subscriptionRef.current = client.subscribe(topic, (message) => {
          const event = parseEvent(message);
          if (event?.type !== 'DASHBOARD_UPDATED') return;
          if (
            currentUsername
            && event.actorUsername
            && event.actorUsername === currentUsername
          ) {
            return;
          }
          onUpdatedRef.current(event);
        });
      },
    });

    client.activate();
    return () => {
      subscriptionRef.current?.unsubscribe();
      subscriptionRef.current = null;
      void client.deactivate();
    };
  }, [dashboardId, publishToken, authenticated, enabled, currentUsername]);
}
