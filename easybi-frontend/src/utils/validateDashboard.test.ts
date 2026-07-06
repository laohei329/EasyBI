import { describe, expect, it } from 'vitest';
import { collectDashboardValidationIssues } from './validateDashboard';
import type { ChartItem, DashboardLayout } from '../types/dashboard';

describe('validateDashboard', () => {
  it('collects legacy conditionFormat on save', () => {
    const charts: ChartItem[] = [
      {
        id: 'c1',
        widgetId: 'w1',
        chartType: 'bar',
        title: '销售',
        datasetId: 'ds1',
        config: {
          chartType: 'bar',
          dimensions: [{ field_name: 'region' }],
          measures: [{ field_name: 'amount', aggregation: 'sum' }],
          conditionFormat: [{ op: 'gt', value: 1 }],
        } as ChartItem['config'],
      },
    ];
    const issues = collectDashboardValidationIssues(charts, { widgets: [] });
    expect(issues.some((i) => i.includes('formatRules'))).toBe(true);
  });

  it('collects foreign field issues before normalize', () => {
    const charts: ChartItem[] = [
      {
        id: 'c1',
        widgetId: 'w1',
        chartType: 'line',
        title: '趋势',
        datasetId: 'ds1',
        config: {
          chartType: 'line',
          dimensions: [{ field_name: 'region' }],
          measures: [{ field_name: 'amount', aggregation: 'sum' }],
          barStyle: { orientation: 'horizontal' },
        },
      },
    ];
    const issues = collectDashboardValidationIssues(charts, { widgets: [] });
    expect(issues.some((i) => i.includes('趋势') && i.includes('barStyle'))).toBe(true);
  });

  it('collects chart and filter issues', () => {
    const charts: ChartItem[] = [
      {
        id: 'c1',
        widgetId: 'w1',
        chartType: 'bar',
        title: '销售',
        datasetId: '',
        config: { chartType: 'bar', dimensions: [], measures: [] },
      },
    ];
    const layout: DashboardLayout = {
      widgets: [
        {
          id: 'f1',
          type: 'filter',
          x: 0,
          y: 0,
          w: 4,
          h: 2,
          config: { filterType: 'select', fieldName: '', datasetId: '' },
        },
      ],
    };
    const issues = collectDashboardValidationIssues(charts, layout);
    expect(issues.some((i) => i.includes('销售'))).toBe(true);
    expect(issues.some((i) => i.includes('筛选器'))).toBe(true);
  });

  it('returns empty when configs are valid', () => {
    const charts: ChartItem[] = [
      {
        id: 'c1',
        widgetId: 'w1',
        chartType: 'bar',
        title: '销售',
        datasetId: 'ds1',
        config: {
          chartType: 'bar',
          dimensions: [{ field_name: 'region' }],
          measures: [{ field_name: 'amount', aggregation: 'sum', alias: 'amount' }],
        },
      },
    ];
    const layout: DashboardLayout = {
      widgets: [
        {
          id: 'w1',
          type: 'chart',
          refId: 'c1',
          x: 0,
          y: 0,
          w: 6,
          h: 4,
        },
        {
          id: 'f1',
          type: 'filter',
          x: 0,
          y: 4,
          w: 4,
          h: 2,
          config: {
            filterType: 'select',
            fieldName: 'region',
            datasetId: 'ds1',
          },
        },
      ],
    };
    expect(collectDashboardValidationIssues(charts, layout)).toEqual([]);
  });

  it('collects image and web layout issues', () => {
    const layout: DashboardLayout = {
      widgets: [
        {
          id: 'img1',
          type: 'image',
          x: 0,
          y: 0,
          w: 4,
          h: 4,
          config: { url: 'http://127.0.0.1/logo.png' },
        },
        {
          id: 'web1',
          type: 'web',
          x: 4,
          y: 0,
          w: 6,
          h: 6,
          config: { url: '' },
        },
      ],
    };
    const issues = collectDashboardValidationIssues([], layout);
    expect(issues.some((i) => i.includes('内网') || i.includes('127.0.0.1'))).toBe(true);
    expect(issues.some((i) => i.includes('Web') && i.includes('不能为空'))).toBe(true);
  });

  it('collects tab reference and linkage issues', () => {
    const charts: ChartItem[] = [
      {
        id: 'c1',
        widgetId: 'w1',
        chartType: 'bar',
        title: 'A',
        datasetId: 'ds1',
        config: {
          chartType: 'bar',
          dimensions: [{ field_name: 'region' }],
          measures: [{ field_name: 'amount', aggregation: 'sum', alias: 'amount' }],
        },
      },
      {
        id: 'c2',
        widgetId: 'w2',
        chartType: 'line',
        title: 'B',
        datasetId: 'ds1',
        config: {
          chartType: 'line',
          dimensions: [{ field_name: 'region' }],
          measures: [{ field_name: 'amount', aggregation: 'sum', alias: 'amount' }],
        },
      },
    ];
    const layout: DashboardLayout = {
      widgets: [
        { id: 'w1', type: 'chart', refId: 'c1', x: 0, y: 0, w: 6, h: 6,
          linkageOutput: [{ sourceWidgetId: 'w1', sourceFieldId: 'region', targetWidgetId: 'w2', targetFieldId: 'region' }] },
        { id: 'w2', type: 'chart', refId: 'c2', x: 6, y: 0, w: 6, h: 6,
          linkageOutput: [{ sourceWidgetId: 'w2', sourceFieldId: 'region', targetWidgetId: 'w1', targetFieldId: 'region' }] },
        { id: 'f1', type: 'filter', x: 0, y: 6, w: 4, h: 2,
          config: { fieldName: 'region', datasetId: 'ds1', targetChartIds: ['missing-chart'] } },
      ],
    };
    const issues = collectDashboardValidationIssues(charts, layout);
    expect(issues.some((i) => i.includes('不存在'))).toBe(true);
    expect(issues.some((i) => i.includes('环路'))).toBe(true);
  });
});
