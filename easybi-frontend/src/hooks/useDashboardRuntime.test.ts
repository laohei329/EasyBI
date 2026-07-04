import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { DashboardDetail } from '../types/dashboard';
import { useDashboardRuntime } from './useDashboardRuntime';
import { renderHook, waitFor } from '@testing-library/react';

function createQueryWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
}

const dashboard: DashboardDetail = {
  id: 'd1',
  name: 'Demo',
  version: 1,
  layoutConfig: {
    widgets: [
      { id: 'f1', type: 'filter', x: 0, y: 0, w: 4, h: 2, config: { fieldName: 'region', label: 'Region' } },
      { id: 't1', type: 'tab', x: 0, y: 2, w: 8, h: 8, config: { tabs: [{ key: 'a', label: 'A' }] } },
    ],
  },
  charts: [],
  themeConfig: {},
};

describe('useDashboardRuntime', () => {
  it('initializes filter widgets and tab keys from dashboard', async () => {
    const params = new URLSearchParams();
    const { result } = renderHook(() => useDashboardRuntime(dashboard, params), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.globalFilters).toHaveLength(1);
      expect(result.current.globalFilters[0].fieldName).toBe('region');
      expect(result.current.tabActiveKeys.t1).toBe('a');
    });
  });

  it('queryMapFromResults indexes by chartId', () => {
    const params = new URLSearchParams();
    const { result } = renderHook(() => useDashboardRuntime(dashboard, params), {
      wrapper: createQueryWrapper(),
    });
    const map = result.current.queryMapFromResults([
      { chartId: 'c1', columns: [], rows: [], queryTimeMs: 1, cacheHit: false },
    ]);
    expect(map.get('c1')?.chartId).toBe('c1');
  });
});
