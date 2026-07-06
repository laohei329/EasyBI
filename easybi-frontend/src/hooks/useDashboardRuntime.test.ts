import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { DashboardDetail } from '../types/dashboard';
import { useDashboardRuntime } from './useDashboardRuntime';
import { act, renderHook, waitFor } from '@testing-library/react';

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

  it('clears linkage and drill when active tab changes', async () => {
    const params = new URLSearchParams();
    const tabbed: DashboardDetail = {
      ...dashboard,
      layoutConfig: {
        widgets: [
          {
            id: 'tab1',
            type: 'tab',
            x: 0,
            y: 0,
            w: 12,
            h: 8,
            config: {
              tabs: [
                { key: 'a', label: 'A', widgets: [] },
                { key: 'b', label: 'B', widgets: [] },
              ],
            },
          },
        ],
      },
    };
    const { result } = renderHook(() => useDashboardRuntime(tabbed, params, { enableInteraction: true }), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => expect(result.current.tabActiveKeys.tab1).toBe('a'));

    act(() => {
      result.current.setLinkageFilter({
        fieldName: 'region',
        value: '华东',
        sourceChartId: 'c1',
      });
      result.current.setDrillStacks({ c1: [{ fieldName: 'region', value: '华东' }] });
    });

    act(() => {
      result.current.setTabActiveKeys({ tab1: 'b' });
    });

    await waitFor(() => {
      expect(result.current.linkageFilter).toBeNull();
      expect(result.current.drillStacks).toEqual({});
    });
  });

  it('clears linkage and drill when viewport width changes', async () => {
    const params = new URLSearchParams();
    const { result, rerender } = renderHook(
      ({ vw }: { vw: number }) =>
        useDashboardRuntime(dashboard, params, { enableInteraction: true, viewportWidth: vw }),
      {
        wrapper: createQueryWrapper(),
        initialProps: { vw: 1200 },
      },
    );

    await waitFor(() => expect(result.current.globalFilters).toHaveLength(1));

    act(() => {
      result.current.setLinkageFilter({
        fieldName: 'region',
        value: '华东',
        sourceChartId: 'c1',
      });
      result.current.setDrillStacks({ c1: [{ fieldName: 'region', value: '华东' }] });
    });

    rerender({ vw: 800 });

    await waitFor(() => {
      expect(result.current.linkageFilter).toBeNull();
      expect(result.current.drillStacks).toEqual({});
    });
  });
});
