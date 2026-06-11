import { describe, expect, it } from 'vitest';
import {
  compareCell,
  needsGroupedDefaultClientSort,
  sortGroupedTableRows,
  sortTableRows,
} from './tableSort';
import { resolveTableColumnKey } from './tableColumns';

const rows = [
  { 地区: '华北', 产品: '产品B', 销售额: 200 },
  { 地区: '华北', 产品: '产品A', 销售额: 100 },
  { 地区: '华东', 产品: '产品C', 销售额: 50 },
  { 地区: '华东', 产品: '产品A', 销售额: 80 },
];

describe('compareCell', () => {
  it('treats null and empty as trailing', () => {
    expect(compareCell(null, 'a')).toBeGreaterThan(0);
    expect(compareCell('a', null)).toBeLessThan(0);
    expect(compareCell('', 'a')).toBeGreaterThan(0);
  });

  it('compares numeric strings numerically', () => {
    expect(compareCell('10', '2')).toBeGreaterThan(0);
    expect(compareCell('2', '10')).toBeLessThan(0);
  });

  it('falls back to Chinese locale for text', () => {
    expect(compareCell('北京', '上海')).not.toBe(0);
  });
});

describe('sortTableRows with display_name columns', () => {
  it('sorts by resolved display column when tableSort stores field_name', () => {
    const rows = [
      { 销售额: 30, 地区: '华北' },
      { 销售额: 10, 地区: '华东' },
      { 销售额: 20, 地区: '华南' },
    ];
    const displayColumns = ['地区', '销售额'];
    const sortField = resolveTableColumnKey('amount', displayColumns, {
      dimensions: [{ field_name: 'region', display_name: '地区' }],
      measures: [{ field_name: 'amount', alias: '销售额' }],
    });
    expect(sortField).toBe('销售额');
    const sorted = sortTableRows(rows, { field: sortField!, order: 'asc' });
    expect(sorted.map((r) => r.销售额)).toEqual([10, 20, 30]);
  });
});

describe('needsGroupedDefaultClientSort', () => {
  const groupCols = ['地区', '产品'];
  const displayColumns = ['地区', '产品', '销售额'];
  const columnContext = {
    dimensions: [
      { field_name: 'region', display_name: '地区' },
      { field_name: 'product', display_name: '产品' },
    ],
    measures: [{ field_name: 'amount', alias: '销售额' }],
  };

  it('returns null for first dimension sort (trust SQL)', () => {
    expect(
      needsGroupedDefaultClientSort(
        { field: '地区', order: 'asc' },
        groupCols,
        displayColumns,
        columnContext,
      ),
    ).toBeNull();
  });

  it('returns sort config for measure field', () => {
    expect(
      needsGroupedDefaultClientSort(
        { field: '销售额', order: 'desc' },
        groupCols,
        displayColumns,
        columnContext,
      ),
    ).toEqual({ field: '销售额', order: 'desc' });
  });

  it('returns sort config for non-first dimension', () => {
    expect(
      needsGroupedDefaultClientSort(
        { field: '产品', order: 'asc' },
        groupCols,
        displayColumns,
        columnContext,
      ),
    ).toEqual({ field: '产品', order: 'asc' });
  });
});

describe('sortGroupedTableRows', () => {
  it('默认按维度列顺序排列', () => {
    const sorted = sortGroupedTableRows(rows, ['地区', '产品'], null);
    expect(sorted.map((r) => [r.地区, r.产品])).toEqual([
      ['华北', '产品A'],
      ['华北', '产品B'],
      ['华东', '产品A'],
      ['华东', '产品C'],
    ]);
  });

  it('按子维度列排序时仅在各上级组内排序', () => {
    const sorted = sortGroupedTableRows(rows, ['地区', '产品'], {
      field: '产品',
      order: 'desc',
    });
    expect(sorted.map((r) => [r.地区, r.产品])).toEqual([
      ['华北', '产品B'],
      ['华北', '产品A'],
      ['华东', '产品C'],
      ['华东', '产品A'],
    ]);
  });

  it('按度量排序时保持维度分组块连续', () => {
    const sorted = sortGroupedTableRows(rows, ['地区', '产品'], {
      field: '销售额',
      order: 'desc',
    });
    expect(sorted.map((r) => r.地区)).toEqual(['华北', '华北', '华东', '华东']);
    expect(sorted.filter((r) => r.地区 === '华北').map((r) => r.销售额)).toEqual([200, 100]);
    expect(sorted.filter((r) => r.地区 === '华东').map((r) => r.销售额)).toEqual([80, 50]);
  });
});
