import { describe, expect, it } from 'vitest';
import {
  buildTableDisplayColumnOptions,
  formatTableQueryMetaSuffix,
  resolveDimColumn,
  resolveTableColumnKey,
  resolveTableDesignerColumnOptions,
} from './tableColumns';

describe('tableColumns', () => {
  it('resolveDimColumn prefers display_name in query columns', () => {
    expect(resolveDimColumn(['销售额', 'region'], { field_name: 'amount', display_name: '销售额' })).toBe(
      '销售额',
    );
    expect(resolveDimColumn(['region'], { field_name: 'region' })).toBe('region');
    expect(resolveDimColumn(['other'], { field_name: 'region', display_name: '地区' })).toBeNull();
  });

  it('resolveTableColumnKey maps field_name to display column title', () => {
    const displayColumns = ['订单日期', '地区', '销售额'];
    const slots = {
      dimensions: [
        { field_name: 'order_date', display_name: '订单日期' },
        { field_name: 'region', display_name: '地区' },
      ],
      measures: [{ field_name: 'amount', alias: '销售额' }],
    };
    expect(resolveTableColumnKey('order_date', displayColumns, slots)).toBe('订单日期');
    expect(resolveTableColumnKey('订单日期', displayColumns, slots)).toBe('订单日期');
    expect(resolveTableColumnKey('amount', displayColumns, slots)).toBe('销售额');
    expect(resolveTableColumnKey('missing', displayColumns, slots)).toBeNull();
  });

  it('buildTableDisplayColumnOptions uses display titles', () => {
    const opts = buildTableDisplayColumnOptions(
      [{ field_name: 'order_date', display_name: '订单日期' }, { field_name: 'region' }],
      [{ field_name: 'amount', alias: '销售额' }],
    );
    expect(opts.map((o) => o.value)).toEqual(['订单日期', 'region', '销售额']);
  });

  it('resolveTableDesignerColumnOptions prefers preview query columns', () => {
    const fromQuery = resolveTableDesignerColumnOptions(
      ['订单日期', '地区', '销售额'],
      [{ field_name: 'order_date', display_name: '订单日期' }, { field_name: 'region' }],
      [{ field_name: 'amount', alias: '销售额' }],
      true,
    );
    expect(fromQuery.map((o) => o.value)).toEqual(['订单日期', '地区', '销售额']);

    const fallback = resolveTableDesignerColumnOptions(
      undefined,
      [{ field_name: 'order_date', display_name: '订单日期' }],
      undefined,
      false,
    );
    expect(fallback.map((o) => o.value)).toEqual(['订单日期']);
  });

  it('formatTableQueryMetaSuffix uses API row metadata when truncated', () => {
    expect(
      formatTableQueryMetaSuffix(
        {
          chartId: '1',
          columns: ['a'],
          rows: Array.from({ length: 1000 }, (_, i) => ({ a: i })),
          queryTimeMs: 10,
          cacheHit: false,
          rowCount: 1000,
          rowLimit: 1000,
          truncated: true,
        },
        { grouped: false },
      ),
    ).toBe('已截断至 1000 行');

    expect(
      formatTableQueryMetaSuffix(
        {
          chartId: '1',
          columns: ['a'],
          rows: [{ a: 1 }],
          queryTimeMs: 10,
          cacheHit: false,
          rowCount: 1,
          rowLimit: 1000,
          truncated: false,
        },
        { grouped: true, groupCols: ['地区'] },
      ),
    ).toBe('维度：地区 · 1 行');
  });
});
