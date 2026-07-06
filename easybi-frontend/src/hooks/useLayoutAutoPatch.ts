import { useCallback, useEffect, useRef } from 'react';
import {
  fetchDashboard,
  patchDashboardLayout,
  patchDashboardLayoutKeepalive,
  warmDashboardCsrfToken,
} from '../api/dashboard';
import { axiosErrorMessage, isAxiosConflictError } from '../api/request';
import { syncLayoutWidgets } from '../pages/dashboard/dashboardLayout';
import { useDashboardStore } from '../stores/useDashboardStore';
import type { DashboardWidget } from '../types/dashboard';

const PATCH_DEBOUNCE_MS = 800;

/**
 * 布局拖拽/缩放松手后 debounce 调用 PATCH layout（仅 layout_config，不 upsert chart）。
 */
export function useLayoutAutoPatch(dashboardId: string | undefined, enabled = false) {
  const timerRef = useRef<number>();
  const inflightRef = useRef(false);
  const pendingRetryRef = useRef(false);
  const dashboardIdRef = useRef(dashboardId);
  dashboardIdRef.current = dashboardId;

  const flushLayoutPatch = useCallback(async (id: string) => {
    if (inflightRef.current) {
      pendingRetryRef.current = true;
      return;
    }
    const state = useDashboardStore.getState();
    if (!state.layoutDirty || state.layoutPatchBlocked) return;

    inflightRef.current = true;
    try {
      const res = await patchDashboardLayout(id, {
        version: state.version,
        layoutConfig: syncLayoutWidgets(state.layoutConfig, state.charts),
      });
      const store = useDashboardStore.getState();
      store.setVersion(res.version);
      store.markLayoutClean();
      useDashboardStore.setState({ remoteLayoutConflict: null, layoutPatchBlocked: false });
    } catch (e) {
      if (isAxiosConflictError(e)) {
        try {
          const detail = await fetchDashboard(id);
          const store = useDashboardStore.getState();
          store.setVersion(detail.version);
          if (store.dirty) {
            useDashboardStore.setState({
              layoutPatchBlocked: true,
              remoteLayoutConflict: {
                message:
                  '布局保存冲突：服务端布局已更新。图表配置仍有未保存修改，请先保存图表或拉取远端布局后再继续编辑。',
                canPullRemote: true,
              },
            });
          } else {
            store.syncRemoteLayoutAfterConflict(detail);
            useDashboardStore.setState({ remoteLayoutConflict: null, layoutPatchBlocked: false });
          }
        } catch (syncErr) {
          console.warn('failed to sync layout after conflict', syncErr);
          useDashboardStore.setState({
            layoutPatchBlocked: true,
            remoteLayoutConflict: {
              message:
                '布局保存冲突：无法同步服务端布局，请手动刷新页面后重试',
            },
          });
        }
      } else {
        console.warn('layout auto-patch failed', axiosErrorMessage(e));
      }
    } finally {
      inflightRef.current = false;
      if (pendingRetryRef.current) {
        pendingRetryRef.current = false;
        const next = useDashboardStore.getState();
        if (next.layoutDirty && !next.layoutPatchBlocked) {
          void flushLayoutPatch(id);
        }
      }
    }
  }, []);

  const scheduleLayoutPatch = useCallback(() => {
    if (!enabled || !dashboardId) return;
    if (useDashboardStore.getState().layoutPatchBlocked) return;
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      void flushLayoutPatch(dashboardId);
    }, PATCH_DEBOUNCE_MS);
  }, [dashboardId, enabled, flushLayoutPatch]);

  const flushPendingLayoutPatch = useCallback(() => {
    window.clearTimeout(timerRef.current);
    const id = dashboardIdRef.current;
    if (!id || useDashboardStore.getState().layoutPatchBlocked) return;
    void flushLayoutPatch(id);
  }, [flushLayoutPatch]);

  const sendKeepaliveLayoutPatch = useCallback(() => {
    const id = dashboardIdRef.current;
    if (!id) return;
    const state = useDashboardStore.getState();
    if (!state.layoutDirty || inflightRef.current || state.layoutPatchBlocked) return;
    patchDashboardLayoutKeepalive(id, {
      version: state.version,
      layoutConfig: syncLayoutWidgets(state.layoutConfig, state.charts),
    });
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void warmDashboardCsrfToken();
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const onBeforeUnload = () => {
      const state = useDashboardStore.getState();
      if (!state.layoutDirty || state.layoutPatchBlocked) return;
      window.clearTimeout(timerRef.current);
      sendKeepaliveLayoutPatch();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.clearTimeout(timerRef.current);
      flushPendingLayoutPatch();
    };
  }, [enabled, flushPendingLayoutPatch, sendKeepaliveLayoutPatch]);

  const onLayoutCommitted = useCallback(
    (_widgets: DashboardWidget[]) => {
      if (!enabled || useDashboardStore.getState().layoutPatchBlocked) return;
      scheduleLayoutPatch();
    },
    [enabled, scheduleLayoutPatch],
  );

  return { onLayoutCommitted, scheduleLayoutPatch, flushPendingLayoutPatch };
}
