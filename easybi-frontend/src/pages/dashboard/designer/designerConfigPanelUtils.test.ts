import { describe, expect, it } from 'vitest';
import type { ChartItem, DashboardLayout } from '../../../types/dashboard';
import { resolveChart, resolveConfigPanelView } from './designerConfigPanelUtils';

const charts: ChartItem[] = [
  {
    id: 'c1',
    widgetId: 'w-chart',
    datasetId: 'ds-1',
    chartType: 'bar',
    config: { chartType: 'bar', dimensions: [], measures: [] },
  },
  {
    id: 'c-tab',
    widgetId: 'w-nested',
    datasetId: 'ds-1',
    chartType: 'line',
    config: { chartType: 'line', dimensions: [], measures: [] },
  },
];

function layout(widgets: DashboardLayout['widgets']): DashboardLayout {
  return { widgets };
}

describe('DesignerConfigPanel utils (右侧配置面板)', () => {
  it('resolveConfigPanelView returns none when nothing selected', () => {
    expect(resolveConfigPanelView(null, layout([]), charts)).toEqual({ kind: 'none' });
    expect(resolveConfigPanelView('missing', layout([{ id: 'w1', type: 'text', x: 0, y: 0, w: 2, h: 1 }]), charts)).toEqual({
      kind: 'none',
    });
  });

  it('routes layout widget types to correct panel kind', () => {
    const widgets = [
      { id: 'w-tab', type: 'tab', x: 0, y: 0, w: 12, h: 3 },
      { id: 'w-text', type: 'text', x: 0, y: 0, w: 6, h: 2 },
      { id: 'w-filter', type: 'filter', x: 0, y: 0, w: 4, h: 2 },
      { id: 'w-image', type: 'image', x: 0, y: 0, w: 4, h: 4 },
      { id: 'w-div', type: 'divider', x: 0, y: 0, w: 12, h: 1 },
      { id: 'w-web', type: 'web', x: 0, y: 0, w: 6, h: 6 },
    ];
    expect(resolveConfigPanelView('w-tab', layout(widgets), charts).kind).toBe('tab');
    expect(resolveConfigPanelView('w-filter', layout(widgets), charts).kind).toBe('filter');
    expect(resolveConfigPanelView('w-web', layout(widgets), charts).kind).toBe('web');
  });

  it('chart widget with refId resolves chart panel', () => {
    const widgets = [{ id: 'w-chart', type: 'chart', refId: 'c1', x: 0, y: 0, w: 6, h: 4 }];
    expect(resolveConfigPanelView('w-chart', layout(widgets), charts)).toEqual({
      kind: 'chart',
      widgetId: 'w-chart',
      chartId: 'c1',
    });
    expect(resolveChart('w-chart', layout(widgets), charts)?.id).toBe('c1');
  });

  it('resolves chart widget nested in tab pane', () => {
    const tabLayout = layout([
      {
        id: 'tab-1',
        type: 'tab',
        x: 0,
        y: 0,
        w: 12,
        h: 6,
        config: {
          tabs: [
            {
              key: 't1',
              label: '页1',
              widgets: [{ id: 'w-nested', type: 'chart', refId: 'c-tab', x: 0, y: 0, w: 6, h: 4 }],
            },
          ],
        },
      },
    ]);
    expect(resolveConfigPanelView('w-nested', tabLayout, charts)).toEqual({
      kind: 'chart',
      widgetId: 'w-nested',
      chartId: 'c-tab',
    });
  });

  it('chart widget without binding is orphan', () => {
    const widgets = [{ id: 'w-orphan', type: 'chart', x: 0, y: 0, w: 4, h: 4 }];
    expect(resolveConfigPanelView('w-orphan', layout(widgets), charts)).toEqual({
      kind: 'chart_orphan',
      widgetId: 'w-orphan',
    });
    expect(resolveChart('w-orphan', layout(widgets), charts)).toBeUndefined();
  });

  it('chart resolved by widgetId when no refId', () => {
    const widgets = [{ id: 'w-chart', type: 'chart', x: 0, y: 0, w: 6, h: 4 }];
    expect(resolveChart('w-chart', layout(widgets), charts)?.id).toBe('c1');
  });
});
