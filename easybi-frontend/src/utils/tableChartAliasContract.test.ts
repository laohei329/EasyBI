import { describe, expect, it } from 'vitest';
import { resolveTableColumnKey } from './tableColumns';

/**
 * 与后端 TableChartAliasContractTest 对齐：display_name / alias → 展示列 → tableSort 字段解析。
 */
describe('tableChartAliasContract', () => {
  it('detail table resolves display_name sort field to query column', () => {
    const displayColumns = ['地区', '销售额'];
    const key = resolveTableColumnKey('销售额', displayColumns, {
      dimensions: [
        { field_name: 'region', display_name: '地区' },
        { field_name: 'amount', display_name: '销售额' },
      ],
    });
    expect(key).toBe('销售额');
  });

  it('grouped table resolves measure alias sort field to query column', () => {
    const displayColumns = ['地区', '销售额'];
    const key = resolveTableColumnKey('销售额', displayColumns, {
      dimensions: [{ field_name: 'region', display_name: '地区' }],
      measures: [{ field_name: 'amount', alias: '销售额' }],
    });
    expect(key).toBe('销售额');
  });
});
