import { describe, expect, it } from 'vitest';
import { initialDesignerSlice } from './sliceBuilders';
import {
  commitHistorySnapshot,
  pushHistoryStack,
  recordCurrentHistory,
  snapshotOf,
  snapshotLayoutOnly,
} from './historyHelpers';
import type { DashboardDesignerState } from './types';

function emptyState(): DashboardDesignerState {
  return {
    name: '',
    description: '',
    version: 1,
    ...structuredClone(initialDesignerSlice),
  } as DashboardDesignerState;
}

describe('historyHelpers', () => {
  it('commitHistorySnapshot seeds [snap] at index 0 when history is empty', () => {
    const state = emptyState();
    const patches: Partial<DashboardDesignerState>[] = [];
    commitHistorySnapshot(
      () => state,
      (partial) => patches.push(partial),
    );
    expect(patches).toHaveLength(1);
    expect(patches[0].history).toHaveLength(1);
    expect(patches[0].historyIndex).toBe(0);
    expect(patches[0].history?.[0]).toEqual(snapshotOf(state));
  });

  it('pushHistoryStack appends snapshot and moves index to top', () => {
    const base = snapshotOf(emptyState());
    const next = snapshotOf({
      ...emptyState(),
      charts: [{ id: 'c1', widgetId: 'w1', datasetId: 'ds', chartType: 'bar', title: 'T', config: { chartType: 'bar' } }],
    });
    const { history, historyIndex } = pushHistoryStack([base], 0, next);
    expect(history).toHaveLength(2);
    expect(historyIndex).toBe(1);
  });

  it('recordCurrentHistory replaces stack top with current canvas', () => {
    const state = emptyState();
    state.charts = [{ id: 'c1', widgetId: 'w1', datasetId: 'ds', chartType: 'bar', title: 'T', config: { chartType: 'bar' } }];
    const patches: Partial<DashboardDesignerState>[] = [];
    recordCurrentHistory(
      () => ({ ...state, history: [snapshotOf(emptyState())], historyIndex: 0 }),
      (partial) => patches.push(partial),
    );
    expect(patches[0].history?.[0].charts).toHaveLength(1);
  });

  it('snapshotLayoutOnly reuses baseline charts reference', () => {
    const baseline = snapshotOf(emptyState());
    baseline.charts = [{ id: 'c1', widgetId: 'w1', datasetId: 'ds', chartType: 'bar', title: 'T', config: { chartType: 'bar' } }];
    const state = emptyState();
    state.layoutConfig.widgets = [{ id: 'w1', type: 'chart', x: 1, y: 2, w: 4, h: 4 }];
    const snap = snapshotLayoutOnly(state, baseline);
    expect(snap.charts).toBe(baseline.charts);
    expect(snap.layoutConfig.widgets[0].x).toBe(1);
  });
});
