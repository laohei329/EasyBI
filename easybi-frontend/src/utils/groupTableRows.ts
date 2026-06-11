import { resolveDimColumn } from './tableColumns';

/** 比较分组键前缀是否相同（用于多级维度 rowSpan） */
function sameGroupPrefix(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
  groupColumns: string[],
  throughIndex: number,
): boolean {
  for (let i = 0; i <= throughIndex; i++) {
    const col = groupColumns[i];
    if (String(a[col] ?? '') !== String(b[col] ?? '')) return false;
  }
  return true;
}

export interface ApplyMultiGroupRowSpanOptions {
  /** 为 true 时保持传入行序（用于已按组内规则排好序的数据） */
  preserveRowOrder?: boolean;
}

/** 为多级分组维度列计算 rowSpan（相同前缀合并单元格） */
export function applyMultiGroupRowSpan<T extends Record<string, unknown>>(
  rows: T[],
  groupColumns: string[],
  options?: ApplyMultiGroupRowSpanOptions,
): (T & { _rowSpan?: Record<string, number>; key: number })[] {
  if (!groupColumns.length || rows.length === 0) {
    return rows.map((r, i) => ({ ...r, key: i }));
  }

  const sorted = options?.preserveRowOrder
    ? [...rows]
    : [...rows].sort((a, b) => {
        for (const col of groupColumns) {
          const cmp = String(a[col] ?? '').localeCompare(String(b[col] ?? ''), undefined, {
            numeric: true,
          });
          if (cmp !== 0) return cmp;
        }
        return 0;
      });

  const out: (T & { _rowSpan?: Record<string, number>; key: number })[] = sorted.map((r, i) => ({
    ...r,
    key: i,
    _rowSpan: {},
  }));

  for (let colIdx = 0; colIdx < groupColumns.length; colIdx++) {
    const col = groupColumns[colIdx];
    let i = 0;
    while (i < out.length) {
      let j = i + 1;
      while (j < out.length && sameGroupPrefix(out[i], out[j], groupColumns, colIdx)) {
        j++;
      }
      const span = j - i;
      for (let k = i; k < j; k++) {
        out[k]._rowSpan![col] = k === i ? span : 0;
      }
      i = j;
    }
  }

  return out;
}

/** @deprecated 单维度分组；请用 applyMultiGroupRowSpan */
export function applyGroupRowSpan<T extends Record<string, unknown>>(
  rows: T[],
  groupColumn: string,
): (T & { _rowSpan?: Record<string, number> })[] {
  return applyMultiGroupRowSpan(rows, groupColumn ? [groupColumn] : []);
}

/** 将配置维度映射为查询结果列名（按 dimensions 顺序） */
export function resolveGroupColumnKeys(
  columns: string[],
  dimensions: Array<{ field_name: string; display_name?: string }>,
): string[] {
  return dimensions
    .map((d) => resolveDimColumn(columns, d))
    .filter((col): col is string => !!col);
}
