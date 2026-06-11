import { describe, expect, it } from 'vitest';
import {
  isRangeFilter,
  normalizeRangeFilterFields,
  resolveRangeBounds,
  resolveRangeVariant,
} from './filterRangeUtils';

describe('filterRangeUtils', () => {
  it('detects range filter type', () => {
    expect(isRangeFilter({ fieldName: 'x', filterType: 'range' })).toBe(true);
    expect(isRangeFilter({ fieldName: 'x', filterType: 'select' })).toBe(false);
  });

  it('resolves range variant', () => {
    expect(resolveRangeVariant({ fieldName: 'x', filterType: 'range', rangeVariant: 'slider' })).toBe('slider');
    expect(resolveRangeVariant({ fieldName: 'x', filterType: 'range' })).toBe('input');
  });

  it('resolves range bounds', () => {
    expect(resolveRangeBounds({ fieldName: 'x', filterType: 'range', rangeMin: 10, rangeMax: 90 })).toEqual({
      min: 10,
      max: 90,
    });
  });

  it('normalizes range filter fields from designer form', () => {
    expect(
      normalizeRangeFilterFields('range', {
        rangeVariant: 'slider',
        rangeMin: 0,
        rangeMax: 100,
      }),
    ).toEqual({
      filterType: 'range',
      rangeVariant: 'slider',
      rangeMin: 0,
      rangeMax: 100,
      rangeStep: undefined,
    });
    expect(normalizeRangeFilterFields('select', {})).toBeNull();
  });
});
