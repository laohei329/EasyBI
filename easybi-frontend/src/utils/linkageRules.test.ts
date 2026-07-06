import { describe, expect, it } from 'vitest';
import type { ChartItem, DashboardLayout } from '../types/dashboard';
import { linkageToChartFilters } from './linkageRules';

const charts: ChartItem[] = [
  { id: 'c-root', widgetId: 'w-root', datasetId: 'ds', chartType: 'bar', title: 'Root', config: { chartType: 'bar', dimensions: [{ field_name: 'region' }], measures: [] } },
  { id: 'c-tab', widgetId: 'w-tab', datasetId: 'ds', chartType: 'line', title: 'Tab chart', config: { chartType: 'line', dimensions: [{ field_name: 'product' }], measures: [] } },
];

describe('linkageToChartFilters', () => {
  it('applies linkage to tab-nested target widget', () => {
    const layout: DashboardLayout = {
      widgets: [
        {
          id: 'w-root',
          type: 'chart',
          refId: 'c-root',
          x: 0,
          y: 0,
          w: 6,
          h: 4,
          linkageOutput: [
            {
              sourceWidgetId: 'w-root',
              sourceFieldId: 'region',
              targetWidgetId: 'w-tab',
              targetFieldId: 'product',
            },
          ],
        },
        {
          id: 'tab-1',
          type: 'tab',
          x: 0,
          y: 4,
          w: 12,
          h: 6,
          config: {
            tabs: [
              {
                key: 't1',
                label: '页1',
                widgets: [
                  {
                    id: 'w-tab',
                    type: 'chart',
                    refId: 'c-tab',
                    x: 0,
                    y: 0,
                    w: 6,
                    h: 4,
                  },
                ],
              },
            ],
          },
        },
      ],
    };

    const filters = linkageToChartFilters(layout, charts, {
      sourceChartId: 'c-root',
      fieldName: 'region',
      value: '华东',
    });

    expect(filters['c-tab']).toEqual([{ fieldName: 'product', op: 'eq', value: '华东' }]);
  });

  it('explicit scope with no rules produces no filters', () => {
    const layout: DashboardLayout = {
      widgets: [
        {
          id: 'w-root',
          type: 'chart',
          refId: 'c-root',
          x: 0,
          y: 0,
          w: 6,
          h: 4,
          linkageScope: 'explicit',
        },
        {
          id: 'w-other',
          type: 'chart',
          refId: 'c-tab',
          x: 6,
          y: 0,
          w: 6,
          h: 4,
        },
      ],
    };

    const filters = linkageToChartFilters(layout, charts, {
      sourceChartId: 'c-root',
      fieldName: 'region',
      value: '华东',
    });

    expect(filters).toEqual({});
  });

  it('all scope without rules links all other charts', () => {
    const layout: DashboardLayout = {
      widgets: [
        {
          id: 'w-root',
          type: 'chart',
          refId: 'c-root',
          x: 0,
          y: 0,
          w: 6,
          h: 4,
        },
        {
          id: 'w-tab',
          type: 'chart',
          refId: 'c-tab',
          x: 6,
          y: 0,
          w: 6,
          h: 4,
        },
      ],
    };

    const filters = linkageToChartFilters(layout, charts, {
      sourceChartId: 'c-root',
      fieldName: 'region',
      value: '华东',
    });

    expect(filters['c-tab']).toEqual([{ fieldName: 'region', op: 'eq', value: '华东' }]);
  });
});
