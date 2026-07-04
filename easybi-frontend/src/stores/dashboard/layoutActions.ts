import type { DashboardSetState, DashboardGetState } from './types';
import { commitHistorySnapshot, pushHistoryStack, snapshotLayoutOnly, applySnapshot } from './historyHelpers';

function withLayoutWidgets(
  layoutConfig: ReturnType<DashboardGetState>['layoutConfig'],
  layoutMode: ReturnType<DashboardGetState>['layoutMode'],
  widgets: ReturnType<DashboardGetState>['layoutConfig']['widgets'],
) {
  if (layoutMode === 'mobile') {
    return {
      ...layoutConfig,
      mobile: { ...layoutConfig.mobile, widgets },
    };
  }
  return { ...layoutConfig, widgets };
}

export function createLayoutActions(set: DashboardSetState, get: DashboardGetState) {
  return {
    bumpLayoutPatchEpoch: () => set((s) => ({ layoutPatchEpoch: s.layoutPatchEpoch + 1 })),

    setThemeConfig: (patch: Partial<ReturnType<typeof get>['themeConfig']>) =>
      set({
        themeConfig: { ...get().themeConfig, ...patch },
        dirty: true,
      }),

    setLayoutBackground: (background: string) => {
      const layoutConfig = { ...get().layoutConfig, background };
      set({ layoutConfig, dirty: true, layoutDirty: true });
    },

    applyGridLayouts: (widgets: ReturnType<typeof get>['layoutConfig']['widgets']) => {
      const { layoutConfig, layoutMode } = get();
      set({
        layoutConfig: withLayoutWidgets(layoutConfig, layoutMode, widgets),
        dirty: true,
        layoutDirty: true,
      });
    },

    commitGridLayouts: (widgets: ReturnType<typeof get>['layoutConfig']['widgets']) => {
      const { history, historyIndex, layoutConfig, layoutMode } = get();
      const baseline = historyIndex >= 0 ? history[historyIndex] : null;
      const before = snapshotLayoutOnly(get(), baseline);
      const { history: h, historyIndex: i } = pushHistoryStack(history, historyIndex, before);
      set({
        history: h,
        historyIndex: i,
        layoutConfig: withLayoutWidgets(layoutConfig, layoutMode, widgets),
        dirty: true,
        layoutDirty: true,
      });
    },

    markLayoutClean: () => set({ layoutDirty: false }),

    selectWidget: (widgetId: string | null) =>
      set((s) => ({
        selectedWidgetId: widgetId,
        selectedWidgetIds: widgetId ? [widgetId] : [],
        historyWidgetId: null,
        configWidgetId: widgetId != null && widgetId === s.configWidgetId ? s.configWidgetId : null,
      })),

    openWidgetConfig: (widgetId: string) =>
      set({ selectedWidgetId: widgetId, configWidgetId: widgetId, historyWidgetId: null }),

    closeWidgetConfig: () => set({ configWidgetId: null }),

    undo: () => {
      const { historyIndex, history } = get();
      if (historyIndex <= 0) return;
      const idx = historyIndex - 1;
      const snap = history[idx];
      set((s) => ({
        ...applySnapshot(s, snap),
        historyIndex: idx,
        layoutPatchEpoch: s.layoutPatchEpoch + 1,
      }));
    },

    redo: () => {
      const { historyIndex, history } = get();
      if (historyIndex >= history.length - 1) return;
      const idx = historyIndex + 1;
      const snap = history[idx];
      set((s) => ({
        ...applySnapshot(s, snap),
        historyIndex: idx,
        layoutPatchEpoch: s.layoutPatchEpoch + 1,
      }));
    },

    canUndo: () => get().historyIndex > 0,
    canRedo: () => get().historyIndex >= 0 && get().historyIndex < get().history.length - 1,
  };
}

export function createChartEditActions(set: DashboardSetState, get: DashboardGetState) {
  return {
    pushHistoryBeforeChartEdit: () => {
      commitHistorySnapshot(get, set);
    },

    ensureWidgetEditHistory: (widgetId: string) => {
      if (get().historyWidgetId === widgetId) return;
      get().pushHistoryBeforeChartEdit();
      set({ historyWidgetId: widgetId });
    },

    updateChart: (chartId: string, patch: Partial<ReturnType<DashboardGetState>['charts'][number]>) => {
      const charts = get().charts.map((c) => {
        if (c.id !== chartId) return c;
        const next = { ...c, ...patch };
        if (patch.config) {
          next.config = { ...c.config, ...patch.config };
        }
        return next;
      });
      set({
        charts,
        dirty: true,
      });
    },
  };
}
