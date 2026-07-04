import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useLayoutAutoPatch } from './useLayoutAutoPatch';

const patchDashboardLayout = vi.fn();

vi.mock('../api/dashboard', () => ({
  patchDashboardLayout: (...args: unknown[]) => patchDashboardLayout(...args),
  warmDashboardCsrfToken: vi.fn().mockResolvedValue(true),
  patchDashboardLayoutKeepalive: vi.fn(),
}));

vi.mock('../pages/dashboard/dashboardLayout', () => ({
  syncLayoutWidgets: (layout: unknown) => layout,
}));

const storeState = {
  version: 1,
  layoutDirty: true,
  layoutConfig: { widgets: [] },
  charts: [],
  setVersion: vi.fn(),
  markLayoutClean: vi.fn(() => {
    // 模拟 PATCH 完成时用户仍在编辑，保持 dirty 以触发重试
    storeState.layoutDirty = true;
  }),
};

vi.mock('../stores/useDashboardStore', () => ({
  useDashboardStore: {
    getState: () => storeState,
    setState: vi.fn(),
  },
}));

describe('useLayoutAutoPatch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeState.layoutDirty = true;
    storeState.version = 1;
    patchDashboardLayout.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve({ version: 2 }), 30);
        }),
    );
  });

  it('retries patch when a second flush arrives while inflight', async () => {
    const { result } = renderHook(() => useLayoutAutoPatch('dash-1', true));

    act(() => {
      result.current.flushPendingLayoutPatch();
      result.current.flushPendingLayoutPatch();
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 80));
    });

    expect(patchDashboardLayout).toHaveBeenCalledTimes(2);
  });
});
