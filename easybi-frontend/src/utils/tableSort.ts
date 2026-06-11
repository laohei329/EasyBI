import type { TableSortConfig } from '../types/chart';
import { resolveTableColumnKey } from './tableColumns';

/** 明细表单元格比较：数字优先，否则中文拼音序 */
export function compareCell(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null || a === '') return 1;
  if (b == null || b === '') return -1;

  const sa = String(a).trim();
  const sb = String(b).trim();
  const na = Number(sa);
  const nb = Number(sb);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && sa !== '' && sb !== '') {
    if (na !== nb) return na - nb;
  }
  return sa.localeCompare(sb, 'zh-CN', { numeric: true, sensitivity: 'base' });
}

/**
 * 分组表默认排序是否需客户端重排：度量或非首维字段排序时，SQL 全局 ORDER BY 可能破坏 rowSpan。
 * 首维排序或无 tableSort 时信任 SQL 行序。
 */
export function needsGroupedDefaultClientSort(
  tableSort: TableSortConfig | null | undefined,
  groupCols: string[],
  displayColumns: string[],
  columnContext: {
    dimensions?: Array<{ field_name: string; display_name?: string }>;
    measures?: Array<{ field_name: string; alias?: string }>;
  },
): TableSortConfig | null {
  if (!tableSort?.field || groupCols.length === 0) return null;
  const key = resolveTableColumnKey(tableSort.field, displayColumns, columnContext);
  if (!key) return null;
  const groupIdx = groupCols.indexOf(key);
  if (groupIdx === 0) return null;
  return { field: key, order: tableSort.order ?? 'asc' };
}

export function sortTableRows<T extends Record<string, unknown>>(
  rows: T[],
  sort?: TableSortConfig | null,
): T[] {
  if (!sort?.field) return rows;
  const dir = sort.order === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => dir * compareCell(a[sort.field], b[sort.field]));
}

function compareGroupPrefix<T extends Record<string, unknown>>(
  a: T,
  b: T,
  groupColumns: string[],
): number {
  for (const col of groupColumns) {
    const cmp = compareCell(a[col], b[col]);
    if (cmp !== 0) return cmp;
  }
  return 0;
}

/**
 * 分组表排序：保持维度分组块连续，仅在各组内（或按维度层级）排序。
 * - 按维度列：先固定上级维度顺序，再在该层级组内排序
 * - 按度量/其它列：在上级维度组内排序（如 地区/产品 结构下按销售额仅在各地区块内排序）
 */
export function sortGroupedTableRows<T extends Record<string, unknown>>(
  rows: T[],
  groupColumns: string[],
  sort?: TableSortConfig | null,
): T[] {
  if (!groupColumns.length) return sortTableRows(rows, sort);
  if (!sort?.field) {
    return [...rows].sort((a, b) => compareGroupPrefix(a, b, groupColumns));
  }

  const dir = sort.order === 'desc' ? -1 : 1;
  const sortField = sort.field;
  const groupIdx = groupColumns.indexOf(sortField);

  return [...rows].sort((a, b) => {
    if (groupIdx >= 0) {
      for (let i = 0; i < groupIdx; i++) {
        const cmp = compareCell(a[groupColumns[i]], b[groupColumns[i]]);
        if (cmp !== 0) return cmp;
      }
      const atLevel = compareCell(a[sortField], b[sortField]);
      if (atLevel !== 0) return dir * atLevel;
      for (let i = groupIdx + 1; i < groupColumns.length; i++) {
        const cmp = compareCell(a[groupColumns[i]], b[groupColumns[i]]);
        if (cmp !== 0) return cmp;
      }
      return 0;
    }

    const prefixCols =
      groupColumns.length > 1 ? groupColumns.slice(0, -1) : groupColumns;
    for (const col of prefixCols) {
      const cmp = compareCell(a[col], b[col]);
      if (cmp !== 0) return cmp;
    }
    return dir * compareCell(a[sortField], b[sortField]);
  });
}