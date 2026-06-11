import { describe, expect, it } from 'vitest';
import {
  buildGroupedTableColumnBindings,
  remapRowsToTableColumnBindings,
} from './tableColumnBindings';

describe('tableColumnBindings', () => {
  it('maps measure field_name to alias title when SQL returns field keys', () => {
    const bindings = buildGroupedTableColumnBindings(
      ['地区', '产品', 'amount', 'quantity'],
      [
        { field_name: 'region', display_name: '地区' },
        { field_name: 'product', display_name: '产品' },
      ],
      [
        { field_name: 'amount', alias: '销售额' },
        { field_name: 'quantity', alias: '数量' },
      ],
    );
    expect(bindings.map((b) => b.title)).toEqual(['地区', '产品', '销售额', '数量']);
    const rows = remapRowsToTableColumnBindings(
      [{ 地区: '华北', 产品: '产品A', amount: 100, quantity: 2 }],
      bindings,
    );
    expect(rows[0].销售额).toBe(100);
    expect(rows[0].数量).toBe(2);
  });

  it('omits measures not yet present in query columns (stale preview)', () => {
    const bindings = buildGroupedTableColumnBindings(
      ['地区', '产品'],
      [
        { field_name: 'region', display_name: '地区' },
        { field_name: 'product', display_name: '产品' },
      ],
      [
        { field_name: 'amount', alias: '销售额' },
        { field_name: 'quantity', alias: '数量' },
      ],
    );
    expect(bindings.map((b) => b.title)).toEqual(['地区', '产品']);
  });
});
