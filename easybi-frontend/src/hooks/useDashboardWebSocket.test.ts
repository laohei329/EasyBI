import { describe, expect, it } from 'vitest';
import {
  dashboardUpdateMessage,
  parseDashboardWsEvent,
  resolveDashboardTopic,
  stompWebSocketUrl,
  wsUrl,
  type DashboardWsEvent,
} from './useDashboardWebSocket';

describe('useDashboardWebSocket helpers', () => {
  it('wsUrl uses native STOMP endpoint', () => {
    expect(wsUrl('pub-1', true)).toBe('/ws-stomp?publishToken=pub-1');
    expect(wsUrl(undefined, true)).toBe('/ws-stomp');
    expect(wsUrl()).toBeNull();
  });

  it('stompWebSocketUrl builds same-origin ws URL', () => {
    expect(stompWebSocketUrl('/ws-stomp')).toMatch(/^wss?:\/\/.+\/ws-stomp$/);
    expect(stompWebSocketUrl('/ws-stomp?publishToken=pub-1')).toContain('/ws-stomp?publishToken=pub-1');
  });

  it('resolveDashboardTopic selects public or dashboard topic', () => {
    expect(resolveDashboardTopic('dash-1', 'pub-1')).toBe('/topic/public/dashboard/pub-1');
    expect(resolveDashboardTopic('dash-1')).toBe('/topic/dashboard/dash-1');
    expect(resolveDashboardTopic()).toBeNull();
  });

  it('parseDashboardWsEvent parses valid payload and rejects invalid json', () => {
    const event: DashboardWsEvent = {
      type: 'DASHBOARD_UPDATED',
      dashboardId: 'dash-1',
      version: 3,
      actorUsername: 'admin',
    };
    expect(parseDashboardWsEvent(JSON.stringify(event))).toEqual(event);
    expect(parseDashboardWsEvent('not-json')).toBeNull();
  });

  it('dashboardUpdateMessage formats actor and version', () => {
    expect(
      dashboardUpdateMessage({
        type: 'DASHBOARD_UPDATED',
        dashboardId: 'dash-1',
        version: 2,
        actorUsername: 'admin',
      }),
    ).toBe('admin 更新了仪表盘（v2）');
  });
});
