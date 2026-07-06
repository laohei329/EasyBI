import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useLayoutAutoPatch } from './useLayoutAutoPatch';

const patchDashboardLayout = vi.fn();
const fetchDashboard = vi.fn();

vi.mock('../api/dashboard', () => ({
  patchDashboardLayout: (...args: unknown[]) => patchDashboardLayout(...args),
  fetchDashboard: (...args: unknown[]) => fetchDashboard(...args),
  warmDashboardCsrfToken: vi.fn().mockResolvedValue(true),
  patchDashboardLayoutKeepalive: vi.fn(),
}));

vi.mock('../api/request', () => ({
  axiosErrorMessage: (e: unknown) => String(e),
  isAxiosConflictError: (e: unknown) =>
    typeof e === 'object' && e !== null && (e as { response?: { status?: number } }).response?.status === 409,
}));

vi.mock('../pages/dashboard/dashboardLayout', () => ({
  syncLayoutWidgets: (layout: unknown) => layout,
}));

const storeState = {
  version: 1,
  layoutDirty: true,
  dirty: false,
  layoutPatchBlocked: false,
  layoutConfig: { widgets: [] },
  charts: [],
  setVersion: vi.fn(),
  markLayoutClean: vi.fn(() => {
    storeState.layoutDirty = false;
  }),
  syncRemoteLayoutAfterConflict: vi.fn(),
};

vi.mock('../stores/useDashboardStore', () => ({
  useDashboardStore: {
    getState: () => storeState,
    setState: vi.fn((partial: Partial<typeof storeState>) => {
      Object.assign(storeState, partial);
    }),
  },
}));

describe('useLayoutAutoPatch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeState.layoutDirty = true;
    storeState.dirty = false;
    storeState.layoutPatchBlocked = false;
    storeState.version = 1;
    patchDashboardLayout.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve({ version: 2 }), 30);
        }),
    );
    fetchDashboard.mockResolvedValue({ version: 3, layoutConfig: { widgets: [] } });
  });

  it('retries patch when a second flush arrives while inflight', async () => {
    storeState.markLayoutClean = vi.fn(() => {
      storeState.layoutDirty = true;
    });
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

  it('blocks further patch after 409 conflict while chart edits are dirty', async () => {
    storeState.markLayoutClean = vi.fn(() => {
      storeState.layoutDirty = false;
    });
    storeState.dirty = true;
    patchDashboardLayout.mockRejectedValue({ response: { status: 409 } });

    const { result } = renderHook(() => useLayoutAutoPatch('dash-1', true));

    await act(async () => {
      await result.current.flushPendingLayoutPatch();
    });

    expect(patchDashboardLayout).toHaveBeenCalledTimes(1);
    expect(storeState.markLayoutClean).not.toHaveBeenCalled();
    expect(storeState.syncRemoteLayoutAfterConflict).not.toHaveBeenCalled();
    expect(storeState.layoutPatchBlocked).toBe(true);

    await act(async () => {
      result.current.scheduleLayoutPatch();
      await result.current.flushPendingLayoutPatch();
    });

    expect(patchDashboardLayout).toHaveBeenCalledTimes(1);
  });
});
