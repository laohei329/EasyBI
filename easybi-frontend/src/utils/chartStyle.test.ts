import { describe, expect, it } from 'vitest';
import { resolveLegendVisible } from './chartStyle';

describe('resolveLegendVisible', () => {
  const withSeries = {
    series: [{ field_name: 'product' }],
    measures: [{ field_name: 'amount', op: 'sum' as const }],
  };

  it('defaults on when series dimension splits legend', () => {
    expect(resolveLegendVisible(undefined, withSeries)).toBe(true);
    expect(resolveLegendVisible({}, withSeries)).toBe(true);
  });

  it('respects explicit false even with series dimension', () => {
    expect(resolveLegendVisible({ showLegend: false }, withSeries)).toBe(false);
  });

  it('respects explicit true without series dimension', () => {
    expect(
      resolveLegendVisible(
        { showLegend: true },
        { series: [], measures: [{ field_name: 'amount', op: 'sum' }] },
      ),
    ).toBe(true);
  });

  it('legend position implies visible', () => {
    expect(resolveLegendVisible({ legendPosition: 'bottom' }, undefined)).toBe(true);
  });
});
