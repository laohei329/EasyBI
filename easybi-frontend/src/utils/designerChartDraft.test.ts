import { describe, expect, it } from 'vitest';
import {
  applyDesignerQueryScope,
  mergeConfigIncompleteQueryResults,
} from './designerChartDraft';
import type { ChartItem } from '../types/dashboard';
import { isChartConfigQueryable } from './chartQueryReadiness';

describe('isChartConfigQueryable', () => {
  it('缺少维度/度量时不可查询', () => {
    const chart: ChartItem = {
      id: 'c1',
      widgetId: 'w1',
      title: '散点图',
      chartType: 'scatter',
      datasetId: 'ds1',
      config: { chartType: 'scatter', dimensions: [], measures: [] },
    };
    expect(isChartConfigQueryable(chart)).toBe(false);
  });

  it('槽位完整时可查询', () => {
    const chart: ChartItem = {
      id: 'c1',
      widgetId: 'w1',
      title: '散点图',
      chartType: 'scatter',
      datasetId: 'ds1',
      config: {
        chartType: 'scatter',
        dimensions: [{ field_name: 'region' }],
        measures: [{ field_name: 'amount', aggregation: 'sum' }],
      },
    };
    expect(isChartConfigQueryable(chart)).toBe(true);
  });
});

describe('applyDesignerQueryScope', () => {
  it('排除配置不完整的 widget', () => {
    const charts: ChartItem[] = [
      {
        id: 'ok',
        widgetId: 'w-ok',
        title: 'OK',
        chartType: 'bar',
        datasetId: 'ds1',
        config: {
          chartType: 'bar',
          dimensions: [{ field_name: 'region' }],
          measures: [{ field_name: 'amount', aggregation: 'sum' }],
        },
      },
      {
        id: 'bad',
        widgetId: 'w-bad',
        title: 'Bad',
        chartType: 'scatter',
        datasetId: 'ds1',
        config: { chartType: 'scatter', dimensions: [], measures: [] },
      },
    ];
    const body = applyDesignerQueryScope(
      {
        chartConfigOverrides: {
          ok: charts[0].config!,
          bad: charts[1].config!,
        },
        draftCharts: charts.map((c) => ({
          chartId: c.id,
          datasetId: c.datasetId!,
          chartType: c.chartType!,
          widgetId: c.widgetId,
        })),
      },
      {
        widgets: [
          { id: 'w-ok', type: 'chart', refId: 'ok', x: 0, y: 0, w: 6, h: 4 },
          { id: 'w-bad', type: 'chart', refId: 'bad', x: 6, y: 0, w: 6, h: 4 },
        ],
      },
      charts,
      {},
    );
    expect(body.widgetIds).toEqual(['w-ok']);
    expect(body.chartConfigOverrides).toEqual({ ok: charts[0].config });
    expect(body.draftCharts?.map((d) => d.chartId)).toEqual(['ok']);
  });
});

describe('mergeConfigIncompleteQueryResults', () => {
  it('为未查询图表补上 configIncomplete 占位', () => {
    const charts: ChartItem[] = [
      {
        id: 'bad',
        widgetId: 'w1',
        title: 'Bad',
        chartType: 'scatter',
        datasetId: 'ds1',
        config: { chartType: 'scatter', dimensions: [], measures: [] },
      },
    ];
    const merged = mergeConfigIncompleteQueryResults(charts, []);
    expect(merged).toHaveLength(1);
    expect(merged[0].configIncomplete).toBe(true);
    expect(merged[0].error).toBeUndefined();
  });
});
