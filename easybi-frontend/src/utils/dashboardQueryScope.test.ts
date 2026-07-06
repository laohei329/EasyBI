import { describe, expect, it } from 'vitest';
import type { ChartItem, DashboardLayout } from '../types/dashboard';
import { resolveScopedChartIds, resolveScopedFilterWidgetIds, filterChartFiltersByScope } from './dashboardQueryScope';
import { linkageToChartFilters } from './linkageRules';

const charts: ChartItem[] = [
  {
    id: 'c-desktop',
    widgetId: 'w-desktop',
    chartType: 'bar',
    title: 'Desktop',
    datasetId: 'ds',
    config: { chartType: 'bar', dimensions: [{ field_name: 'region' }], measures: [] },
  },
  {
    id: 'c-mobile',
    widgetId: 'w-mobile',
    chartType: 'line',
    title: 'Mobile',
    datasetId: 'ds',
    config: { chartType: 'line', dimensions: [{ field_name: 'region' }], measures: [] },
  },
];

describe('resolveScopedChartIds', () => {
  const layout: DashboardLayout = {
    widgets: [
      { id: 'w-desktop', type: 'chart', refId: 'c-desktop', x: 0, y: 0, w: 6, h: 4 },
    ],
    mobile: {
      widgets: [{ id: 'w-mobile', type: 'chart', refId: 'c-mobile', x: 0, y: 0, w: 6, h: 4 }],
    },
  };

  it('desktop mode excludes mobile-only charts', () => {
    const ids = resolveScopedChartIds(layout, charts, { layoutMode: 'desktop' });
    expect(ids.has('c-desktop')).toBe(true);
    expect(ids.has('c-mobile')).toBe(false);
  });

  it('mobile mode excludes desktop-only charts', () => {
    const ids = resolveScopedChartIds(layout, charts, { layoutMode: 'mobile' });
    expect(ids.has('c-mobile')).toBe(true);
    expect(ids.has('c-desktop')).toBe(false);
  });

  it('viewportWidth switches to mobile widgets below breakpoint', () => {
    const narrow = resolveScopedChartIds(layout, charts, { viewportWidth: 400, tabActiveKeys: {} });
    expect(narrow.has('c-mobile')).toBe(true);
    expect(narrow.has('c-desktop')).toBe(false);
    const wide = resolveScopedChartIds(layout, charts, { viewportWidth: 1200, tabActiveKeys: {} });
    expect(wide.has('c-desktop')).toBe(true);
    expect(wide.has('c-mobile')).toBe(false);
  });
});

describe('resolveScopedFilterWidgetIds', () => {
  const layout: DashboardLayout = {
    widgets: [
      {
        id: 'f-desktop',
        type: 'filter',
        x: 0,
        y: 0,
        w: 4,
        h: 2,
        config: { fieldName: 'region', datasetId: 'ds' },
      },
    ],
    mobile: {
      widgets: [
        {
          id: 'f-mobile',
          type: 'filter',
          x: 0,
          y: 0,
          w: 4,
          h: 2,
          config: { fieldName: 'city', datasetId: 'ds' },
        },
      ],
    },
  };

  it('returns filters on selected canvas only', () => {
    expect(resolveScopedFilterWidgetIds(layout, { layoutMode: 'desktop' })).toEqual(
      new Set(['f-desktop']),
    );
    expect(resolveScopedFilterWidgetIds(layout, { layoutMode: 'mobile' })).toEqual(
      new Set(['f-mobile']),
    );
  });

  it('excludes filters in inactive tab panes', () => {
    const tabLayout: DashboardLayout = {
      widgets: [
        {
          id: 'tab1',
          type: 'tab',
          x: 0,
          y: 0,
          w: 12,
          h: 4,
          config: {
            tabs: [
              {
                key: 'a',
                label: 'A',
                widgets: [
                  {
                    id: 'f-active',
                    type: 'filter',
                    x: 0,
                    y: 0,
                    w: 4,
                    h: 2,
                    config: { fieldName: 'region', datasetId: 'ds' },
                  },
                ],
              },
              {
                key: 'b',
                label: 'B',
                widgets: [
                  {
                    id: 'f-inactive',
                    type: 'filter',
                    x: 0,
                    y: 0,
                    w: 4,
                    h: 2,
                    config: { fieldName: 'city', datasetId: 'ds' },
                  },
                ],
              },
            ],
          },
        },
      ],
    };
    const ids = resolveScopedFilterWidgetIds(tabLayout, {
      layoutMode: 'desktop',
      tabActiveKeys: { tab1: 'a' },
    });
    expect(ids.has('f-active')).toBe(true);
    expect(ids.has('f-inactive')).toBe(false);
  });
});

describe('linkageToChartFilters scoped', () => {
  it('all scope respects scopedChartIds', () => {
    const layout: DashboardLayout = {
      widgets: [
        { id: 'w1', type: 'chart', refId: 'c1', x: 0, y: 0, w: 6, h: 4 },
        { id: 'w2', type: 'chart', refId: 'c2', x: 6, y: 0, w: 6, h: 4 },
      ],
    };
    const chartList: ChartItem[] = [
      {
        id: 'c1',
        widgetId: 'w1',
        chartType: 'bar',
        title: 'A',
        datasetId: 'ds',
        config: { chartType: 'bar', dimensions: [{ field_name: 'region' }], measures: [] },
      },
      {
        id: 'c2',
        widgetId: 'w2',
        chartType: 'bar',
        title: 'B',
        datasetId: 'ds',
        config: { chartType: 'bar', dimensions: [{ field_name: 'region' }], measures: [] },
      },
    ];
    const filters = linkageToChartFilters(
      layout,
      chartList,
      { sourceChartId: 'c1', fieldName: 'region', value: '华东' },
      new Set(['c1']),
    );
    expect(filters).toEqual({});
  });
});

describe('filterChartFiltersByScope', () => {
  it('returns undefined when scoped chart set is empty', () => {
    const filtered = filterChartFiltersByScope(
      { c1: [{ fieldName: 'region', op: 'eq', value: '华东' }] },
      new Set(),
    );
    expect(filtered).toBeUndefined();
  });
});
