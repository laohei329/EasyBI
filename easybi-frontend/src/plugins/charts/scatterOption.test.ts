import { describe, expect, it } from 'vitest';
import { buildScatterOption } from './scatterOption';
import type { ChartQueryResult, ScatterChartConfig } from '../../types/chart';

const baseData: ChartQueryResult = {
  chartId: 'c1',
  columns: ['region', 'amount'],
  rows: [
    { region: '华北', amount: 100 },
    { region: '华东', amount: 200 },
  ],
  queryTimeMs: 1,
  cacheHit: false,
};

describe('buildScatterOption', () => {
  it('单度量：生成分类轴与散点序列', () => {
    const config: ScatterChartConfig = {
      chartType: 'scatter',
      dimensions: [{ field_name: 'region' }],
      measures: [{ field_name: 'amount', aggregation: 'sum', alias: '销售额' }],
    };
    const option = buildScatterOption(config, baseData);
    const xAxis = Array.isArray(option.xAxis) ? option.xAxis[0] : option.xAxis;
    expect((xAxis as { data?: string[] }).data).toEqual(['华北', '华东']);
    const series = Array.isArray(option.series) ? option.series : [option.series];
    expect(series).toHaveLength(1);
    expect(series[0]).toMatchObject({ type: 'scatter', name: '销售额' });
    expect(series[0]?.data).toEqual([
      [0, 100],
      [1, 200],
    ]);
  });

  it('系列维度：按系列拆分多条散点序列', () => {
    const config: ScatterChartConfig = {
      chartType: 'scatter',
      dimensions: [{ field_name: 'region' }],
      series: [{ field_name: 'product' }],
      measures: [{ field_name: 'amount', aggregation: 'sum', alias: '销售额' }],
    };
    const data: ChartQueryResult = {
      ...baseData,
      columns: ['region', 'product', 'amount'],
      rows: [
        { region: '华北', product: 'A', amount: 10 },
        { region: '华北', product: 'B', amount: 20 },
        { region: '华东', product: 'A', amount: 30 },
      ],
    };
    const option = buildScatterOption(config, data);
    const series = Array.isArray(option.series) ? option.series : [option.series];
    expect(series).toHaveLength(2);
    expect(series.map((s) => s.name)).toEqual(['A', 'B']);
    expect(series[0]?.data).toEqual([
      [0, 10],
      [1, 30],
    ]);
    expect(series[1]?.data).toEqual([
      [0, 20],
      [1, 0],
    ]);
  });

  it('多度量：并列多个散点序列', () => {
    const config: ScatterChartConfig = {
      chartType: 'scatter',
      dimensions: [{ field_name: 'region' }],
      measures: [
        { field_name: 'amount', aggregation: 'sum', alias: '销售额' },
        { field_name: 'qty', aggregation: 'sum', alias: '数量' },
      ],
    };
    const data: ChartQueryResult = {
      ...baseData,
      columns: ['region', '销售额', '数量'],
      rows: [
        { region: '华北', 销售额: 100, 数量: 5 },
        { region: '华东', 销售额: 200, 数量: 8 },
      ],
    };
    const option = buildScatterOption(config, data);
    const series = Array.isArray(option.series) ? option.series : [option.series];
    expect(series).toHaveLength(2);
    expect(series.map((s) => s.name)).toEqual(['销售额', '数量']);
    expect(series[0]?.data).toEqual([
      [0, 100],
      [1, 200],
    ]);
  });
});
