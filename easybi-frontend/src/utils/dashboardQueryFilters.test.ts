import { describe, expect, it } from 'vitest';
import { globalFiltersToRuntime, withVisibleWidgetIds } from './dashboardQueryFilters';
import type { ChartItem, DashboardLayout } from '../types/dashboard';

describe('globalFiltersToRuntime', () => {
  const layout: DashboardLayout = {
    grid: { cols: 12, rowHeight: 30 },
    widgets: [
      {
        id: 'f1',
        type: 'filter',
        x: 0,
        y: 0,
        w: 4,
        h: 2,
        config: { fieldName: 'order_date', filterType: 'dateRange', datasetId: 'ds1' },
      },
    ],
  };

  it('converts dateRange to between filter', () => {
    const filters = globalFiltersToRuntime(layout, [
      { widgetId: 'f1', fieldName: 'order_date', value: '2024-01-01', valueTo: '2024-12-31' },
    ]);
    expect(filters).toEqual([
      { fieldName: 'order_date', op: 'between', value: '2024-01-01', valueTo: '2024-12-31' },
    ]);
  });
});

describe('withVisibleWidgetIds', () => {
  const charts: ChartItem[] = [
    {
      id: 'c1',
      widgetId: 'w-chart',
      dashboardId: 'd1',
      datasetId: 'ds1',
      chartType: 'bar',
      title: '图1',
      config: {},
    },
  ];

  it('returns empty widgetIds when all charts hidden by inactive tab', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30 },
      widgets: [
        {
          id: 'tab1',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 2,
          config: {
            tabs: [
              { key: 'a', label: 'A', widgetIds: [] },
              { key: 'b', label: 'B', widgetIds: ['w-chart'] },
            ],
          },
        },
      ],
    };
    const body = withVisibleWidgetIds({}, layout, charts, { tab1: 'a' });
    expect(body.widgetIds).toEqual([]);
  });

  it('omits widgetIds when no charts are hidden', () => {
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30 },
      widgets: [
        {
          id: 'tab1',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 2,
          config: {
            tabs: [
              { key: 'a', label: 'A', widgetIds: ['w-chart'] },
              { key: 'b', label: 'B', widgetIds: [] },
            ],
          },
        },
      ],
    };
    const body = withVisibleWidgetIds({}, layout, charts, { tab1: 'a' });
    expect(body.widgetIds).toBeUndefined();
  });

  it('limits widgetIds to charts on the active tab', () => {
    const twoCharts: ChartItem[] = [
      ...charts,
      {
        id: 'c2',
        widgetId: 'w-other',
        dashboardId: 'd1',
        datasetId: 'ds1',
        chartType: 'line',
        title: '图2',
        config: {},
      },
    ];
    const layout: DashboardLayout = {
      grid: { cols: 12, rowHeight: 30 },
      widgets: [
        {
          id: 'tab1',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 2,
          config: {
            tabs: [
              { key: 'a', label: 'A', widgetIds: ['w-chart'] },
              { key: 'b', label: 'B', widgetIds: ['w-other'] },
            ],
          },
        },
      ],
    };
    const body = withVisibleWidgetIds({}, layout, twoCharts, { tab1: 'a' });
    expect(body.widgetIds).toEqual(['w-chart']);
  });
});
