import type { DashboardDesignerState, Snapshot } from './types';
import { MAX_HISTORY } from './types';

export function snapshotOf(
  state: Pick<
    DashboardDesignerState,
    'layoutConfig' | 'charts' | 'themeConfig' | 'globalFilters' | 'linkageFilter'
  >,
): Snapshot {
  return {
    layoutConfig: JSON.parse(JSON.stringify(state.layoutConfig)),
    charts: JSON.parse(JSON.stringify(state.charts)),
    themeConfig: JSON.parse(JSON.stringify(state.themeConfig)),
    globalFilters: JSON.parse(JSON.stringify(state.globalFilters)),
    linkageFilter: state.linkageFilter ? JSON.parse(JSON.stringify(state.linkageFilter)) : null,
  };
}

export function pushHistoryStack(
  history: Snapshot[],
  historyIndex: number,
  snap: Snapshot,
): { history: Snapshot[]; historyIndex: number } {
  const trimmed = history.slice(0, historyIndex + 1);
  trimmed.push(snap);
  if (trimmed.length > MAX_HISTORY) {
    trimmed.shift();
    return { history: trimmed, historyIndex: trimmed.length - 1 };
  }
  return { history: trimmed, historyIndex: trimmed.length - 1 };
}

export function commitHistorySnapshot(
  get: () => DashboardDesignerState,
  set: (partial: Partial<DashboardDesignerState>) => void,
) {
  const { history, historyIndex, layoutConfig, charts, themeConfig, globalFilters, linkageFilter } = get();
  const snap = snapshotOf({ layoutConfig, charts, themeConfig, globalFilters, linkageFilter });
  if (historyIndex < 0) {
    set({ history: [snap], historyIndex: 0 });
    return;
  }
  const { history: h, historyIndex: i } = pushHistoryStack(history, historyIndex, snap);
  set({ history: h, historyIndex: i });
}

/** 变更完成后将栈顶快照与当前画布对齐（与 buildSliceFromDetail 基线一致）。 */
export function recordCurrentHistory(
  get: () => DashboardDesignerState,
  set: (partial: Partial<DashboardDesignerState>) => void,
) {
  const { history, historyIndex, layoutConfig, charts, themeConfig, globalFilters, linkageFilter } = get();
  const snap = snapshotOf({ layoutConfig, charts, themeConfig, globalFilters, linkageFilter });
  if (historyIndex < 0) {
    set({ history: [snap], historyIndex: 0 });
    return;
  }
  const next = history.slice(0, historyIndex + 1);
  next[historyIndex] = snap;
  set({ history: next });
}

export function pushHistoryBeforeChartEditImpl(
  get: () => DashboardDesignerState,
  set: (partial: Partial<DashboardDesignerState>) => void,
) {
  const { history, historyIndex, layoutConfig, charts, themeConfig, globalFilters, linkageFilter } = get();
  const snap = snapshotOf({ layoutConfig, charts, themeConfig, globalFilters, linkageFilter });
  if (historyIndex < 0) {
    set({ history: [snap], historyIndex: 0 });
    return;
  }
  const { history: h, historyIndex: i } = pushHistoryStack(history, historyIndex, snap);
  set({ history: h, historyIndex: i });
}

export function applySnapshot(state: DashboardDesignerState, snap: Snapshot): Partial<DashboardDesignerState> {
  return {
    layoutConfig: snap.layoutConfig,
    charts: snap.charts,
    themeConfig: snap.themeConfig,
    globalFilters: snap.globalFilters,
    linkageFilter: snap.linkageFilter,
    dirty: true,
  };
}
