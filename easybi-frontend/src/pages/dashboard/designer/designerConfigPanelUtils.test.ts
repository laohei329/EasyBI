import { describe, expect, it } from 'vitest';
import type { ChartItem } from '../../../types/dashboard';
import { resolveChart, resolveConfigPanelView } from './designerConfigPanelUtils';

const charts: ChartItem[] = [
  {
    id: 'c1',
    widgetId: 'w-chart',
    datasetId: 'ds-1',
    chartType: 'bar',
    config: { chartType: 'bar', dimensions: [], measures: [] },
  },
];

describe('DesignerConfigPanel utils (右侧配置面板)', () => {
  it('resolveConfigPanelView returns none when nothing selected', () => {
    expect(resolveConfigPanelView(null, [], charts)).toEqual({ kind: 'none' });
    expect(resolveConfigPanelView('missing', [{ id: 'w1', type: 'text' }], charts)).toEqual({
      kind: 'none',
    });
  });

  it('routes layout widget types to correct panel kind', () => {
    const widgets = [
      { id: 'w-tab', type: 'tab' },
      { id: 'w-text', type: 'text' },
      { id: 'w-filter', type: 'filter' },
      { id: 'w-image', type: 'image' },
      { id: 'w-div', type: 'divider' },
      { id: 'w-web', type: 'web' },
    ];
    expect(resolveConfigPanelView('w-tab', widgets, charts).kind).toBe('tab');
    expect(resolveConfigPanelView('w-filter', widgets, charts).kind).toBe('filter');
    expect(resolveConfigPanelView('w-web', widgets, charts).kind).toBe('web');
  });

  it('chart widget with refId resolves chart panel', () => {
    const widgets = [{ id: 'w-chart', type: 'chart', refId: 'c1' }];
    expect(resolveConfigPanelView('w-chart', widgets, charts)).toEqual({
      kind: 'chart',
      widgetId: 'w-chart',
      chartId: 'c1',
    });
    expect(resolveChart('w-chart', widgets, charts)?.id).toBe('c1');
  });

  it('chart widget without binding is orphan', () => {
    const widgets = [{ id: 'w-orphan', type: 'chart' }];
    expect(resolveConfigPanelView('w-orphan', widgets, charts)).toEqual({
      kind: 'chart_orphan',
      widgetId: 'w-orphan',
    });
    expect(resolveChart('w-orphan', widgets, charts)).toBeUndefined();
  });

  it('chart resolved by widgetId when no refId', () => {
    const widgets = [{ id: 'w-chart', type: 'chart' }];
    expect(resolveChart('w-chart', widgets, charts)?.id).toBe('c1');
  });
});
