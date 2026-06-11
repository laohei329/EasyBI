import { describe, expect, it } from 'vitest';
import { cellStyleByRules } from './conditionFormat';

describe('cellStyleByRules', () => {
  const columnContext = {
    displayColumns: ['订单日期', '销售额'],
    dimensions: [{ field_name: 'order_date', display_name: '订单日期' }],
    measures: [{ field_name: 'amount', alias: '销售额' }],
  };

  it('matches rule by display column title', () => {
    const style = cellStyleByRules(
      100,
      '销售额',
      [{ target: 'cell', field: '销售额', op: 'gt', value: 50, color: '#f00' }],
      columnContext,
    );
    expect(style?.color).toBe('#f00');
  });

  it('resolves legacy field_name rules to display column', () => {
    const style = cellStyleByRules(
      100,
      '销售额',
      [{ target: 'cell', field: 'amount', op: 'gt', value: 50, background: '#eee' }],
      columnContext,
    );
    expect(style?.background).toBe('#eee');
  });

  it('returns undefined when rule targets another column', () => {
    const style = cellStyleByRules(
      100,
      '订单日期',
      [{ target: 'cell', field: 'amount', op: 'gt', value: 50, color: '#f00' }],
      columnContext,
    );
    expect(style).toBeUndefined();
  });
});
