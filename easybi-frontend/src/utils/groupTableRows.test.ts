import { describe, expect, it } from 'vitest';
import { applyMultiGroupRowSpan } from './groupTableRows';
import { sortGroupedTableRows } from './tableSort';

/** SQL 全局按度量排序后，同维度值可能被其它维度块隔开 */
const scrambledByMeasure = [
  { 地区: '华北', 销售额: 300 },
  { 地区: '华东', 销售额: 500 },
  { 地区: '华北', 销售额: 100 },
];

describe('applyMultiGroupRowSpan', () => {
  it('without client reorder, non-contiguous dimension rows do not merge', () => {
    const out = applyMultiGroupRowSpan(scrambledByMeasure, ['地区'], { preserveRowOrder: true });
    expect(out.map((r) => r._rowSpan?.['地区'])).toEqual([1, 1, 1]);
  });

  it('after sortGroupedTableRows by measure, same dimension rows merge', () => {
    const ordered = sortGroupedTableRows(scrambledByMeasure, ['地区'], {
      field: '销售额',
      order: 'desc',
    });
    const out = applyMultiGroupRowSpan(ordered, ['地区'], { preserveRowOrder: true });
    expect(out.map((r) => r._rowSpan?.['地区'])).toEqual([2, 0, 1]);
    expect(out[0].地区).toBe('华北');
    expect(out[2].地区).toBe('华东');
  });
});
