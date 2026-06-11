import { applyGlobalFilterChange } from '../../utils/globalFilterState';
import { clearCascadeDescendantFilters } from '../../utils/filterCascade';
import type { DashboardDetail } from '../../types/dashboard';
import type { DashboardSetState, DashboardGetState, LinkageFilterState, LoadDashboardOptions, DesignerSliceData } from './types';
import { buildSliceFromDetail, captureSlice, initialState } from './sliceBuilders';
import { defaultLayout } from '../../pages/dashboard/dashboardLayout';

const MAX_SLICE_CACHE = 5;
const sliceAccessOrder: string[] = [];

function touchSliceAccess(id: string) {
  const idx = sliceAccessOrder.indexOf(id);
  if (idx >= 0) {
    sliceAccessOrder.splice(idx, 1);
  }
  sliceAccessOrder.push(id);
}

function trimSliceCache(cache: Record<string, DesignerSliceData>, keepId: string) {
  touchSliceAccess(keepId);
  const next = { ...cache };
  while (Object.keys(next).length > MAX_SLICE_CACHE) {
    const victim = sliceAccessOrder.find((key) => key !== keepId && key in next);
    if (!victim) {
      break;
    }
    delete next[victim];
    const victimIdx = sliceAccessOrder.indexOf(victim);
    if (victimIdx >= 0) {
      sliceAccessOrder.splice(victimIdx, 1);
    }
  }
  return next;
}

export function createSessionActions(set: DashboardSetState, get: DashboardGetState) {
  return {
    switchDashboard: (d: DashboardDetail, options?: LoadDashboardOptions) => {
      const state = get();
      const fromServer = options?.fromServer === true;
      if (state.dashboardId === d.id && state.dirty && !fromServer) {
        return;
      }
      let sliceCache = state.sliceCache;
      if (state.dashboardId && state.dashboardId !== d.id) {
        sliceCache = trimSliceCache(
          { ...sliceCache, [state.dashboardId]: captureSlice(state) },
          d.id,
        );
      }
      if (!fromServer && sliceCache[d.id]) {
        touchSliceAccess(d.id);
        set({ ...sliceCache[d.id], dashboardId: d.id, sliceCache });
        return;
      }
      const built = buildSliceFromDetail(d);
      touchSliceAccess(d.id);
      set({
        name: built.name,
        description: built.description,
        version: built.version,
        layoutConfig: built.layoutConfig,
        themeConfig: built.themeConfig,
        charts: built.charts,
        selectedWidgetId: built.selectedWidgetId,
        configWidgetId: built.configWidgetId,
        globalFilters: built.globalFilters,
        linkageHighlight: built.linkageHighlight,
        linkageFilter: built.linkageFilter,
        drillStacks: built.drillStacks,
        tabActiveKeys: built.tabActiveKeys,
        history: built.history,
        historyIndex: built.historyIndex,
        historyWidgetId: built.historyWidgetId,
        dirty: built.dirty,
        layoutPatchEpoch: built.layoutPatchEpoch,
        dashboardId: d.id,
        sliceCache,
      });
    },

    loadDashboard: (d: DashboardDetail, options?: LoadDashboardOptions) =>
      get().switchDashboard(d, { ...options, fromServer: true }),

    discardSliceCache: (id: string) => {
      const next = { ...get().sliceCache };
      delete next[id];
      const idx = sliceAccessOrder.indexOf(id);
      if (idx >= 0) {
        sliceAccessOrder.splice(idx, 1);
      }
      set({ sliceCache: next });
    },

    reset: () => {
      sliceAccessOrder.length = 0;
      set({ ...initialState, layoutConfig: defaultLayout(), sliceCache: {} });
    },

    setMeta: (name: string, description?: string) =>
      set({ name, description: description ?? '', dirty: true }),

    setVersion: (v: number) => set({ version: v }),

    markClean: () => set({ dirty: false }),
  };
}

export function createInteractionActions(set: DashboardSetState, get: DashboardGetState) {
  return {
    setGlobalFilter: (
      widgetId: string,
      fieldName: string,
      value: string,
      valueTo?: string,
      values?: string[],
    ) => {
      const layout = get().layoutConfig;
      let globalFilters = applyGlobalFilterChange(
        get().globalFilters,
        widgetId,
        fieldName,
        value,
        valueTo,
        values,
      );
      globalFilters = clearCascadeDescendantFilters(layout, widgetId, globalFilters);
      set({ globalFilters, dirty: true });
    },

    clearAllFilters: () =>
      set((s) => ({
        globalFilters: s.globalFilters.map((f) => ({
          ...f,
          value: '',
          valueTo: '',
          values: undefined,
        })),
        dirty: true,
      })),

    setLinkageFilter: (filter: LinkageFilterState | null) =>
      set({
        linkageFilter: filter,
        linkageHighlight: filter?.sourceChartId ?? null,
      }),

    clearLinkage: () => set({ linkageFilter: null, linkageHighlight: null }),

    setDrillStack: (chartId: string, stack: import('../../types/interaction').DrillStackEntry[]) =>
      set((s) => ({
        drillStacks: { ...s.drillStacks, [chartId]: stack },
      })),

    popDrillStack: (chartId: string, depth: number) =>
      set((s) => ({
        drillStacks: {
          ...s.drillStacks,
          [chartId]: (s.drillStacks[chartId] ?? []).slice(0, depth),
        },
      })),

    clearDrillStack: (chartId: string) =>
      set((s) => {
        const next = { ...s.drillStacks };
        delete next[chartId];
        return { drillStacks: next };
      }),
  };
}
