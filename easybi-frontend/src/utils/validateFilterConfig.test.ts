import { describe, expect, it } from 'vitest';
import { validateFilterConfig } from './validateFilterConfig';

describe('validateFilterConfig', () => {
  it('rejects range input when min >= max', () => {
    const issues = validateFilterConfig({
      fieldName: 'amount',
      datasetId: 'ds1',
      filterType: 'range',
      rangeVariant: 'input',
      rangeMin: 100,
      rangeMax: 10,
    });
    expect(issues.some((i) => i.field === 'rangeMin')).toBe(true);
  });

  it('accepts valid range input', () => {
    const issues = validateFilterConfig({
      fieldName: 'amount',
      datasetId: 'ds1',
      filterType: 'range',
      rangeVariant: 'input',
      rangeMin: 0,
      rangeMax: 100,
    });
    expect(issues).toHaveLength(0);
  });
});
