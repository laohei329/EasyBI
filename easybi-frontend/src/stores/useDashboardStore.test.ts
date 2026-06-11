import { beforeEach, describe, expect, it } from 'vitest';
import { useDashboardStore } from './useDashboardStore';
import { initialDesignerSlice } from './dashboard/sliceBuilders';

function resetStore() {
  useDashboardStore.setState({
    dashboardId: 'dash-test',
    sliceCache: {},
    ...structuredClone(initialDesignerSlice),
  });
}

describe('useDashboardStore widget/layout actions', () => {
  beforeEach(() => {
    resetStore();
  });

  it('addChart appends chart, layout widget, and marks dirty', () => {
    useDashboardStore.getState().addChart('bar', 'ds-1', 'Sales', {
      barStyle: { orientation: 'vertical' },
    });

    const state = useDashboardStore.getState();
    expect(state.charts).toHaveLength(1);
    expect(state.charts[0]).toMatchObject({
      chartType: 'bar',
      datasetId: 'ds-1',
      title: 'Sales',
    });
    expect(state.layoutConfig.widgets).toHaveLength(1);
    expect(state.layoutConfig.widgets[0]).toMatchObject({
      type: 'chart',
      refId: state.charts[0].id,
    });
    expect(state.selectedWidgetId).toBeNull();
    expect(state.configWidgetId).toBeNull();
    expect(state.dirty).toBe(true);
    expect(state.history).toHaveLength(1);
    expect(state.historyIndex).toBe(0);
  });

  it('undo after addChart removes the added chart', () => {
    useDashboardStore.getState().addChart('line', 'ds-1');
    useDashboardStore.getState().addChart('bar', 'ds-1');
    expect(useDashboardStore.getState().charts).toHaveLength(2);
    expect(useDashboardStore.getState().canUndo()).toBe(true);

    useDashboardStore.getState().undo();

    const afterUndo = useDashboardStore.getState();
    expect(afterUndo.charts).toHaveLength(1);
    expect(afterUndo.charts[0].chartType).toBe('line');
    expect(afterUndo.layoutConfig.widgets).toHaveLength(1);
  });

  it('commitGridLayouts records history and updates widget positions', () => {
    useDashboardStore.getState().addChart('line', 'ds-1');
    const widgetId = useDashboardStore.getState().charts[0].widgetId;
    const widgets = useDashboardStore.getState().layoutConfig.widgets.map((w) =>
      w.id === widgetId ? { ...w, x: 2, y: 3, w: 6, h: 4 } : w,
    );

    useDashboardStore.getState().commitGridLayouts(widgets);

    const state = useDashboardStore.getState();
    expect(state.history).toHaveLength(2);
    expect(state.historyIndex).toBe(1);
    expect(state.layoutConfig.widgets[0]).toMatchObject({ x: 2, y: 3, w: 6, h: 4 });
    expect(state.dirty).toBe(true);
  });

  it('undo restores previous layout after commitGridLayouts', () => {
    useDashboardStore.getState().addChart('table', 'ds-1');
    const before = structuredClone(useDashboardStore.getState().layoutConfig.widgets);
    const widgetId = useDashboardStore.getState().charts[0].widgetId;
    const moved = before.map((w) => (w.id === widgetId ? { ...w, x: 5, y: 5 } : w));

    useDashboardStore.getState().commitGridLayouts(moved);
    expect(useDashboardStore.getState().canUndo()).toBe(true);

    useDashboardStore.getState().undo();

    const afterUndo = useDashboardStore.getState();
    expect(afterUndo.layoutConfig.widgets).toEqual(before);
    expect(afterUndo.layoutPatchEpoch).toBe(1);
  });

  it('bumpLayoutPatchEpoch increments counter', () => {
    expect(useDashboardStore.getState().layoutPatchEpoch).toBe(0);
    useDashboardStore.getState().bumpLayoutPatchEpoch();
    expect(useDashboardStore.getState().layoutPatchEpoch).toBe(1);
  });
});
