import { describe, expect, it } from 'vitest';
import type { ChartItem, DashboardLayout, DashboardWidget } from '../types/dashboard';
import {
  applyKpiBoundsToLayout,
  resolveKpiWidgetBounds,
  withKpiWidgetBounds,
} from './kpiWidgetLayout';

function kpiChart(overrides: Partial<ChartItem> = {}): ChartItem {
  return {
    id: 'chart-1',
    widgetId: 'widget-1',
    datasetId: 'ds-1',
    chartType: 'kpi',
    title: '销售额',
    config: { chartType: 'kpi', measures: [{ field: 'amount', agg: 'sum' }] },
    ...overrides,
  };
}

function chartWidget(overrides: Partial<DashboardWidget> = {}): DashboardWidget {
  return {
    id: 'widget-1',
    type: 'chart',
    refId: 'chart-1',
    x: 0,
    y: 0,
    w: 4,
    h: 3,
    ...overrides,
  };
}

describe('resolveKpiWidgetBounds', () => {
  it('uses default 4x4 when compare is off', () => {
    expect(resolveKpiWidgetBounds({ chartType: 'kpi' })).toEqual({
      defaultW: 4,
      defaultH: 4,
    });
  });

  it('keeps defaultH when compare is on', () => {
    expect(
      resolveKpiWidgetBounds({
        chartType: 'kpi',
        kpiCompare: { enabled: true, type: 'mom', period: 'day', dateField: 'd' },
      }),
    ).toEqual({
      defaultW: 4,
      defaultH: 4,
    });
  });
});

describe('withKpiWidgetBounds', () => {
  it('does not force min size or bump h for KPI charts', () => {
    const chart = kpiChart({
      config: {
        chartType: 'kpi',
        measures: [{ field: 'amount', agg: 'sum' }],
        kpiCompare: { enabled: true, type: 'mom', period: 'day', dateField: 'd' },
      },
    });
    const widget = withKpiWidgetBounds(chartWidget({ h: 2, minH: 4 }), chart);
    expect(widget.h).toBe(2);
    expect(widget.minH).toBe(4);
  });

  it('leaves non-KPI widgets unchanged', () => {
    const widget = chartWidget({ type: 'text' as DashboardWidget['type'] });
    expect(withKpiWidgetBounds(widget, kpiChart())).toBe(widget);
  });

  it('does not raise free.height in free layout', () => {
    const layout = {
      positionMode: 'free' as const,
      grid: { cols: 12, rowHeight: 30, margin: [8, 8] as [number, number], designWidth: 1200 },
      widgets: [],
    };
    const chart = kpiChart({
      config: {
        chartType: 'kpi',
        measures: [{ field: 'amount', agg: 'sum' }],
        kpiCompare: { enabled: true, type: 'mom', period: 'day', dateField: 'd' },
      },
    });
    const widget = withKpiWidgetBounds(
      chartWidget({
        h: 3,
        free: { left: 0, top: 0, width: 120, height: 50 },
      }),
      chart,
      layout,
    );
    expect(widget.free?.height).toBe(50);
  });
});

describe('applyKpiBoundsToLayout', () => {
  it('returns layout unchanged', () => {
    const chart = kpiChart({
      config: {
        chartType: 'kpi',
        measures: [{ field: 'amount', agg: 'sum' }],
        kpiCompare: { enabled: true, type: 'yoy', period: 'month', dateField: 'd' },
      },
    });
    const layout: DashboardLayout = {
      widgets: [chartWidget({ h: 2 })],
    };

    const next = applyKpiBoundsToLayout(layout, chart);
    expect(next).toBe(layout);
    expect(next.widgets?.[0]?.h).toBe(2);
  });
});
