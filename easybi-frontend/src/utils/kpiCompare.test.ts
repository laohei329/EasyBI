import { describe, expect, it } from 'vitest';
import { buildKpiComparePeriodLabels, readKpiCompareRate } from './kpiCompare';

describe('readKpiCompareRate', () => {
  it('computes positive growth', () => {
    expect(readKpiCompareRate(120, 100)).toBeCloseTo(20, 5);
  });

  it('computes negative growth', () => {
    expect(readKpiCompareRate(80, 100)).toBeCloseTo(-20, 5);
  });

  it('returns null when previous is zero', () => {
    expect(readKpiCompareRate(100, 0)).toBeNull();
  });

  it('returns null for non-finite values', () => {
    expect(readKpiCompareRate(Number.NaN, 10)).toBeNull();
    expect(readKpiCompareRate(10, Number.NaN)).toBeNull();
  });
});

describe('buildKpiComparePeriodLabels', () => {
  it('builds mom day labels', () => {
    const labels = buildKpiComparePeriodLabels(
      { enabled: true, type: 'mom', period: 'day', dateField: 'order_date' },
      new Date(2026, 5, 11),
    );
    expect(labels?.rangeDescription).toBe('2026年06月11日 vs 2026年06月10日');
  });

  it('builds yoy day labels', () => {
    const labels = buildKpiComparePeriodLabels(
      { enabled: true, type: 'yoy', period: 'day', dateField: 'order_date' },
      new Date(2026, 5, 11),
    );
    expect(labels?.rangeDescription).toBe('2026年06月11日 vs 2025年06月11日');
  });

  it('builds mom month labels', () => {
    const labels = buildKpiComparePeriodLabels(
      { enabled: true, type: 'mom', period: 'month', dateField: 'order_date' },
      new Date(2026, 5, 11),
    );
    expect(labels?.rangeDescription).toBe('2026年06月 vs 2026年05月');
  });

  it('builds yoy month labels', () => {
    const labels = buildKpiComparePeriodLabels(
      { enabled: true, type: 'yoy', period: 'month', dateField: 'order_date' },
      new Date(2026, 5, 11),
    );
    expect(labels?.rangeDescription).toBe('2026年06月 vs 2025年06月');
  });

  it('builds mom year labels', () => {
    const labels = buildKpiComparePeriodLabels(
      { enabled: true, type: 'mom', period: 'year', dateField: 'order_date' },
      new Date(2026, 5, 11),
    );
    expect(labels?.rangeDescription).toBe('2026年 vs 2025年');
  });

  it('builds yoy year labels', () => {
    const labels = buildKpiComparePeriodLabels(
      { enabled: true, type: 'yoy', period: 'year', dateField: 'order_date' },
      new Date(2026, 5, 11),
    );
    expect(labels?.rangeDescription).toBe('2026年 vs 2025年');
  });

  it('returns null when disabled', () => {
    expect(buildKpiComparePeriodLabels({ enabled: false })).toBeNull();
  });
});
