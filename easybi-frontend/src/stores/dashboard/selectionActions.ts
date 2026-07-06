import { message } from 'antd';
import type { DashboardSetState, DashboardGetState } from './types';
import { commitHistorySnapshot, pushHistoryStack, snapshotLayoutOnly } from './historyHelpers';
import {
  resolveAlignCanvasBounds,
  validateAlignSelectionScope,
} from '../../utils/freeAlignScope';
import { cloneWidgetsForPaste } from '../../utils/dashboardLayoutUtils';
import { syncLayoutWidgets } from '../../pages/dashboard/dashboardLayout';
import {
  applyFreeAlignAction,
  clampFreeRectToCanvas,
  convertLayoutToFree,
  convertLayoutToGrid,
  FREE_PASTE_OFFSET_PX,
  isFreePositionMode,
  reorderWidgetZIndex,
  syncWidgetFreeGrid,
  widgetMinFreeSize,
  type FreeAlignAction,
} from '../../utils/layoutFree';
import type { DashboardPositionMode } from '../../types/dashboard';
import {
  getScopedWidgets,
  mapScopedWidgets,
  resolvePrimaryScope,
  findWidgetScope,
  type WidgetCanvasScope,
} from '../../utils/widgetLayoutScope';

function defaultScope(layoutMode: 'desktop' | 'mobile'): WidgetCanvasScope {
  return layoutMode === 'mobile' ? { kind: 'mobile' } : { kind: 'root' };
}

function selectedIdList(get: DashboardGetState): string[] {
  const raw = get().selectedWidgetIds.length
    ? get().selectedWidgetIds
    : get().selectedWidgetId
      ? [get().selectedWidgetId]
      : [];
  return raw.filter((id): id is string => id != null);
}

function layoutSnapshotBefore(get: DashboardGetState) {
  const { history, historyIndex } = get();
  const baseline = historyIndex >= 0 ? history[historyIndex] : null;
  return snapshotLayoutOnly(get(), baseline);
}

export function createSelectionActions(set: DashboardSetState, get: DashboardGetState) {
  return {
    selectWidgetWithModifier: (widgetId: string | null, additive: boolean) => {
      if (!widgetId) {
        set({ selectedWidgetId: null, selectedWidgetIds: [] });
        return;
      }
      if (!additive) {
        set({
          selectedWidgetId: widgetId,
          selectedWidgetIds: [widgetId],
          configWidgetId: get().configWidgetId === widgetId ? get().configWidgetId : null,
        });
        return;
      }
      const current = get().selectedWidgetIds.length
        ? get().selectedWidgetIds
        : get().selectedWidgetId
          ? [get().selectedWidgetId]
          : [];
      const next = current.includes(widgetId)
        ? current.filter((id) => id !== widgetId)
        : [...current, widgetId];
      const filtered = next.filter((id): id is string => id != null);
      set({
        selectedWidgetIds: filtered,
        selectedWidgetId: filtered[0] ?? null,
      });
    },

    clearWidgetSelection: () => set({ selectedWidgetIds: [], selectedWidgetId: null }),

    nudgeSelectedWidgets: (dx: number, dy: number) => {
      const ids = new Set(selectedIdList(get));
      if (!ids.size || (dx === 0 && dy === 0)) return;

      const { history, historyIndex } = get();
      const before = layoutSnapshotBefore(get);
      const { history: h, historyIndex: i } = pushHistoryStack(history, historyIndex, before);

      const mode = get().layoutMode;
      const layoutConfig = get().layoutConfig;
      const scope =
        resolvePrimaryScope(layoutConfig, [...ids], mode) ?? defaultScope(mode);
      const canvasWidth = layoutConfig.grid?.designWidth ?? 1200;

      const nextLayout = mapScopedWidgets(layoutConfig, scope, (widgets) =>
        widgets.map((w) => {
          if (!ids.has(w.id)) return w;
          if (isFreePositionMode(layoutConfig) && w.free) {
            const next = {
              ...w,
              free: {
                ...w.free,
                left: Math.max(0, w.free.left + dx),
                top: Math.max(0, w.free.top + dy),
              },
            };
            return syncWidgetFreeGrid(next, layoutConfig, canvasWidth);
          }
          return { ...w, x: Math.max(0, w.x + dx), y: Math.max(0, w.y + dy) };
        }),
        mode,
      );

      set({
        history: h,
        historyIndex: i,
        layoutConfig: nextLayout,
        dirty: true,
        layoutDirty: true,
      });
    },

    copySelectedWidgets: () => {
      const ids = new Set(selectedIdList(get));
      if (!ids.size) return;
      const layoutConfig = get().layoutConfig;
      const mode = get().layoutMode;
      const scope =
        resolvePrimaryScope(layoutConfig, [...ids], mode) ?? defaultScope(mode);
      const widgets = getScopedWidgets(layoutConfig, scope, mode).filter((w) => ids.has(w.id));
      set({ widgetClipboard: { widgets: structuredClone(widgets), scope } });
    },

    pasteWidgets: () => {
      const clip = get().widgetClipboard;
      if (!clip?.widgets?.length) return;
      commitHistorySnapshot(get, set);
      const layoutConfig = get().layoutConfig;
      const mode = get().layoutMode;
      const canvasWidth = layoutConfig.grid?.designWidth ?? 1200;
      const freeMode = isFreePositionMode(layoutConfig);
      const scope = clip.scope ?? defaultScope(mode);
      const { widgets: newWidgets, charts: newCharts } = cloneWidgetsForPaste(
        clip.widgets,
        get().charts,
        freeMode ? { gridOffset: 1, freeOffsetPx: FREE_PASTE_OFFSET_PX } : 1,
      );

      const current = getScopedWidgets(layoutConfig, scope, mode);
      let merged = [...current, ...newWidgets];
      merged = merged.map((w) =>
        freeMode && w.free ? syncWidgetFreeGrid(w, layoutConfig, canvasWidth) : w,
      );
      if (freeMode) {
        merged = reorderWidgetZIndex(merged, new Set(newWidgets.map((w) => w.id)), 'front');
      }

      let nextLayout = mapScopedWidgets(layoutConfig, scope, () => merged, mode);
      const allCharts = [...get().charts, ...newCharts];
      if (newCharts.length > 0) {
        nextLayout = syncLayoutWidgets(nextLayout, allCharts);
      }

      set({
        charts: allCharts,
        layoutConfig: nextLayout,
        selectedWidgetIds: newWidgets.map((w) => w.id),
        selectedWidgetId: newWidgets[0]?.id ?? null,
        dirty: true,
        layoutDirty: true,
      });
    },

    reorderSelectedWidgetsZ: (position: 'front' | 'back', widgetId?: string) => {
      const ids = new Set(widgetId ? [widgetId] : selectedIdList(get));
      if (!ids.size) return;

      const layoutConfig = get().layoutConfig;
      if (!isFreePositionMode(layoutConfig)) return;

      const { history, historyIndex } = get();
      const before = layoutSnapshotBefore(get);
      const { history: h, historyIndex: i } = pushHistoryStack(history, historyIndex, before);

      const mode = get().layoutMode;
      const scope =
        resolvePrimaryScope(layoutConfig, [...ids], mode) ?? defaultScope(mode);
      const canvasWidth = layoutConfig.grid?.designWidth ?? 1200;

      const nextLayout = mapScopedWidgets(layoutConfig, scope, (widgets) =>
        reorderWidgetZIndex(widgets, ids, position).map((w) =>
          w.free ? syncWidgetFreeGrid(w, layoutConfig, canvasWidth) : w,
        ),
        mode,
      );

      set({
        history: h,
        historyIndex: i,
        layoutConfig: nextLayout,
        dirty: true,
        layoutDirty: true,
      });
    },

    setLayoutMode: (mode: 'desktop' | 'mobile') => {
      const layoutConfig = get().layoutConfig;
      const idList = get().selectedWidgetIds.length
        ? get().selectedWidgetIds
        : get().selectedWidgetId
          ? [get().selectedWidgetId]
          : [];
      const kept = idList.filter((id) => findWidgetScope(layoutConfig, id, mode));
      set({
        layoutMode: mode,
        selectedWidgetIds: kept,
        selectedWidgetId: kept[0] ?? null,
        linkageFilter: null,
        linkageHighlight: null,
        drillStacks: {},
      });
    },

    setGridCompactType: (compactType: 'vertical' | 'horizontal' | null) => {
      const layoutConfig = get().layoutConfig;
      set({
        layoutConfig: {
          ...layoutConfig,
          grid: { ...layoutConfig.grid, compactType },
        },
        dirty: true,
        layoutDirty: true,
      });
    },

    setShowGridLines: (show: boolean) => {
      const layoutConfig = get().layoutConfig;
      set({
        layoutConfig: {
          ...layoutConfig,
          grid: { ...layoutConfig.grid, showGridLines: show },
        },
      });
    },

    setSnapEnabled: (enabled: boolean) => set({ snapEnabled: enabled }),

    setPositionMode: (positionMode: DashboardPositionMode, canvasWidth?: number) => {
      const layoutConfig = get().layoutConfig;
      const width = canvasWidth ?? layoutConfig.grid?.designWidth ?? 1200;
      const next =
        positionMode === 'free'
          ? convertLayoutToFree(layoutConfig, width)
          : convertLayoutToGrid(layoutConfig, width);
      set({
        layoutConfig: {
          ...next,
          grid: { ...next.grid, designWidth: width },
        },
        dirty: true,
        layoutDirty: true,
      });
    },

    setFreeMoveUnit: (moveUnit: number) => {
      const layoutConfig = get().layoutConfig;
      set({
        layoutConfig: {
          ...layoutConfig,
          grid: { ...layoutConfig.grid, moveUnit: Math.max(1, moveUnit) },
        },
        dirty: true,
      });
    },

    setFreeDesignHeight: (designHeight: number) => {
      const layoutConfig = get().layoutConfig;
      set({
        layoutConfig: {
          ...layoutConfig,
          grid: { ...layoutConfig.grid, designHeight: Math.max(200, designHeight) },
        },
        dirty: true,
      });
    },

    dismissRemoteLayoutConflict: () => set({ remoteLayoutConflict: null }),

    updateSelectedWidgetsFree: (patch: Partial<import('../../types/dashboard').WidgetFreeRect>) => {
      const ids = new Set(selectedIdList(get));
      if (!ids.size || !isFreePositionMode(get().layoutConfig)) return;

      const { history, historyIndex } = get();
      const before = layoutSnapshotBefore(get);
      const { history: h, historyIndex: i } = pushHistoryStack(history, historyIndex, before);

      const layoutConfig = get().layoutConfig;
      const mode = get().layoutMode;
      const scope =
        resolvePrimaryScope(layoutConfig, [...ids], mode) ?? defaultScope(mode);
      const canvasWidth = layoutConfig.grid?.designWidth ?? 1200;
      const charts = get().charts;

      const nextLayout = mapScopedWidgets(layoutConfig, scope, (widgets) =>
        widgets.map((w) => {
          if (!ids.has(w.id) || !w.free) return w;
          const chart =
            w.type === 'chart' && w.refId ? charts.find((c) => c.id === w.refId) : undefined;
          const mins = widgetMinFreeSize(w, layoutConfig, canvasWidth, chart);
          let free = clampFreeRectToCanvas({ ...w.free, ...patch }, mins, canvasWidth);
          if (patch.lockAspectRatio && free.width > 0 && free.height > 0) {
            free = { ...free, aspectRatio: free.width / free.height };
          }
          return syncWidgetFreeGrid({ ...w, free }, layoutConfig, canvasWidth);
        }),
        mode,
      );

      set({
        history: h,
        historyIndex: i,
        layoutConfig: nextLayout,
        dirty: true,
        layoutDirty: true,
      });
    },

    alignSelectedWidgetsFree: (action: FreeAlignAction, liveCanvasWidth?: number) => {
      const idList = selectedIdList(get);
      const ids = new Set(idList);
      if (!isFreePositionMode(get().layoutConfig)) return false;

      const layoutConfig = get().layoutConfig;
      const mode = get().layoutMode;
      const scopeCheck = validateAlignSelectionScope(layoutConfig, idList, mode);
      if (!scopeCheck.ok) {
        message.warning(scopeCheck.message);
        return false;
      }
      const scope = scopeCheck.scope;

      const { history, historyIndex } = get();
      const before = layoutSnapshotBefore(get);
      const { history: h, historyIndex: i } = pushHistoryStack(history, historyIndex, before);

      const { width: canvasWidth, height: canvasHeight } = resolveAlignCanvasBounds(
        layoutConfig,
        scope,
        liveCanvasWidth,
      );
      const charts = get().charts;
      const isResizeAlign =
        action === 'equalWidth' ||
        action === 'equalHeight' ||
        action === 'equalSize';
      const isEqualReflow =
        action === 'equalWidth' ||
        action === 'equalHeight' ||
        action === 'equalSize';

      const nextLayout = mapScopedWidgets(layoutConfig, scope, (widgets) => {
        const { widgets: aligned, overlapWarning } = applyFreeAlignAction(
          widgets,
          ids,
          action,
          canvasWidth,
          canvasHeight,
        );
        if (overlapWarning) message.warning(overlapWarning);
        return aligned.map((w) => {
          if (!ids.has(w.id) || !w.free) return w;
          const chart =
            w.type === 'chart' && w.refId ? charts.find((c) => c.id === w.refId) : undefined;
          const mins = widgetMinFreeSize(w, layoutConfig, canvasWidth, chart);
          let free = w.free;
          if (isResizeAlign && !isEqualReflow) {
            free = clampFreeRectToCanvas(free, mins, canvasWidth);
          } else {
            free = {
              ...free,
              width: Math.max(mins.width, free.width),
              height: Math.max(mins.height, free.height),
            };
          }
          return syncWidgetFreeGrid({ ...w, free }, layoutConfig, canvasWidth);
        });
      }, mode);

      set({
        history: h,
        historyIndex: i,
        layoutConfig: nextLayout,
        dirty: true,
        layoutDirty: true,
      });
      return true;
    },

    groupSelectedWidgets: () => {
      const ids = new Set(selectedIdList(get));
      if (ids.size < 2 || !isFreePositionMode(get().layoutConfig)) return;

      const { history, historyIndex } = get();
      const before = layoutSnapshotBefore(get);
      const { history: h, historyIndex: i } = pushHistoryStack(history, historyIndex, before);

      const layoutConfig = get().layoutConfig;
      const mode = get().layoutMode;
      const scope =
        resolvePrimaryScope(layoutConfig, [...ids], mode) ?? defaultScope(mode);
      const groupId = `grp-${Date.now()}`;

      const nextLayout = mapScopedWidgets(layoutConfig, scope, (widgets) =>
        widgets.map((w) => (ids.has(w.id) ? { ...w, groupId } : w)),
        mode,
      );

      set({
        history: h,
        historyIndex: i,
        layoutConfig: nextLayout,
        dirty: true,
        layoutDirty: true,
      });
    },
  };
}
