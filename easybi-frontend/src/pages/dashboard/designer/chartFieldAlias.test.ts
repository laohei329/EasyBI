import { describe, expect, it } from 'vitest';
import { normalizeTableHeaderAlias } from './chartFieldAlias';

describe('normalizeTableHeaderAlias', () => {
  it('keeps custom alias', () => {
    expect(normalizeTableHeaderAlias('amount', '销售额')).toBe('销售额');
  });

  it('drops empty or same-as-field alias', () => {
    expect(normalizeTableHeaderAlias('amount', '')).toBeUndefined();
    expect(normalizeTableHeaderAlias('amount', 'amount')).toBeUndefined();
    expect(normalizeTableHeaderAlias('amount', '  amount  ')).toBeUndefined();
  });
});
