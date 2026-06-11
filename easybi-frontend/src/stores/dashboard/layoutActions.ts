import type { DashboardSetState, DashboardGetState } from './types';
import { commitHistorySnapshot, pushHistoryStack, snapshotOf, applySnapshot } from './historyHelpers';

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
      set({ layoutConfig, dirty: true });
    },

    applyGridLayouts: (widgets: ReturnType<typeof get>['layoutConfig']['widgets']) => {
      set({
        layoutConfig: { ...get().layoutConfig, widgets },
        dirty: true,
      });
    },

    commitGridLayouts: (widgets: ReturnType<typeof get>['layoutConfig']['widgets']) => {
      const before = snapshotOf(get());
      const { history, historyIndex } = get();
      const { history: h, historyIndex: i } = pushHistoryStack(history, historyIndex, before);
      set({
        history: h,
        historyIndex: i,
        layoutConfig: { ...get().layoutConfig, widgets },
        dirty: true,
      });
    },

    selectWidget: (widgetId: string | null) =>
      set((s) => ({
        selectedWidgetId: widgetId,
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
      set({
        charts: get().charts.map((c) => {
          if (c.id !== chartId) return c;
          const next = { ...c, ...patch };
          if (patch.config) {
            next.config = { ...c.config, ...patch.config };
          }
          return next;
        }),
        dirty: true,
      });
    },
  };
}
