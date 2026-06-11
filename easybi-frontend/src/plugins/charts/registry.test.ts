import { describe, expect, it } from 'vitest';
import { resolveChartTypeLabel } from './registry';
import type { ChartConfig } from '../../types/chart';

describe('resolveChartTypeLabel', () => {
  it('shows 柱状图 for vertical bar', () => {
    const config: ChartConfig = {
      chartType: 'bar',
      dimensions: [],
      measures: [],
      barStyle: { orientation: 'vertical' },
    };
    expect(resolveChartTypeLabel('bar', config)).toBe('柱状图');
    expect(resolveChartTypeLabel('bar')).toBe('柱状图');
  });

  it('shows 条形图 for horizontal bar', () => {
    const config: ChartConfig = {
      chartType: 'bar',
      dimensions: [],
      measures: [],
      barStyle: { orientation: 'horizontal' },
    };
    expect(resolveChartTypeLabel('bar', config)).toBe('条形图');
  });

  it('keeps other chart labels', () => {
    expect(resolveChartTypeLabel('line')).toBe('折线图');
  });
});
