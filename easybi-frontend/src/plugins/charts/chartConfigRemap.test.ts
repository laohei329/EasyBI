import { describe, expect, it } from 'vitest';
import { remapChartConfigForTypeChange } from './chartConfigRemap';
import type { ChartConfig, ChartConfigFor, ChartType } from '../../types/chart';

const deps = {
  defaultConfig: <T extends ChartType>(type: T): ChartConfigFor<T> =>
    ({
      chartType: type,
      dimensions: [],
      measures: [],
    }) as ChartConfigFor<T>,
  editorMeta: (type: ChartType) => {
    if (type === 'gauge' || type === 'progress') {
      return { showDimensions: false, showMeasures: true, showSeries: false };
    }
    if (type === 'bar') {
      return { showDimensions: true, showMeasures: true, showSeries: true };
    }
    return { showDimensions: true, showMeasures: true, showSeries: false };
  },
};

describe('remapChartConfigForTypeChange', () => {
  it('maps pivot rows/columns to bar dimensions', () => {
    const prev: ChartConfig = {
      chartType: 'pivot',
      rows: [{ field_name: 'region' }],
      columns: [{ field_name: 'year' }],
      measures: [{ field_name: 'amount', aggregation: 'sum', alias: 'amount' }],
    };
    const next = remapChartConfigForTypeChange(prev, 'bar', deps);
    expect(next.dimensions?.map((d) => d.field_name)).toEqual(['region']);
    expect(next.series?.map((d) => d.field_name)).toEqual(['year']);
    expect(next.measures?.[0]?.field_name).toBe('amount');
  });

  it('keeps only first measure for gauge', () => {
    const prev: ChartConfig = {
      chartType: 'bar',
      dimensions: [{ field_name: 'region' }],
      measures: [
        { field_name: 'amount', aggregation: 'sum', alias: 'amount' },
        { field_name: 'qty', aggregation: 'sum', alias: 'qty' },
      ],
    };
    const next = remapChartConfigForTypeChange(prev, 'gauge', deps);
    expect(next.dimensions).toEqual([]);
    expect(next.measures).toHaveLength(1);
    expect(next.measures?.[0]?.field_name).toBe('amount');
  });

  it('preserves formatRules on type change', () => {
    const prev: ChartConfig = {
      chartType: 'line',
      dimensions: [{ field_name: 'month' }],
      measures: [{ field_name: 'amount', aggregation: 'sum', alias: 'amount' }],
      formatRules: [{ target: 'series', op: 'gt', value: 0, color: '#f00' }],
    };
    const next = remapChartConfigForTypeChange(prev, 'bar', deps);
    expect(next.formatRules).toEqual(prev.formatRules);
  });
});
