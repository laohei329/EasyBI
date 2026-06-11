import { describe, expect, it } from 'vitest';
import {
  bindingDisplayLabel,
  cartesianCategoryAxisName,
  cartesianValueAxisName,
  measureSeriesName,
} from './chartDataHelpers';
import type { BarChartConfig } from '../../types/chart';

describe('chartDataHelpers display labels', () => {
  const config: BarChartConfig = {
    chartType: 'bar',
    dimensions: [{ field_name: 'region', display_name: '地区' }],
    measures: [{ field_name: 'amount', aggregation: 'sum', alias: '销售额' }],
  };

  it('bindingDisplayLabel returns custom alias only', () => {
    expect(bindingDisplayLabel({ field_name: 'region', display_name: '地区' })).toBe('地区');
    expect(bindingDisplayLabel({ field_name: 'region' })).toBeUndefined();
  });

  it('measureSeriesName uses alias', () => {
    expect(measureSeriesName(config.measures[0])).toBe('销售额');
  });

  it('cartesian axis names reflect config aliases', () => {
    expect(cartesianCategoryAxisName(config)).toBe('地区');
    expect(cartesianValueAxisName(config)).toBe('销售额');
  });
});
