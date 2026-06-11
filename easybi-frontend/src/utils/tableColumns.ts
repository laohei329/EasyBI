import type { ChartQueryResult } from '../types/chart';
import { buildGroupedTableColumnBindings } from './tableColumnBindings';

export function tableDimensionTitle(dim: { field_name?: string; display_name?: string }): string {
  const field = (dim.field_name ?? '').trim();
  return (dim.display_name?.trim() || field);
}

export function tableMeasureTitle(measure: { field_name?: string; alias?: string }): string {
  const field = (measure.field_name ?? '').trim();
  return (measure.alias?.trim() || field);
}

/** 将维度配置映射为查询结果中的列名 */
export function resolveDimColumn(
  columns: string[],
  dim?: { field_name: string; display_name?: string },
): string | null {
  if (!dim?.field_name) return null;
  if (columns.includes(dim.field_name)) return dim.field_name;
  if (dim.display_name && columns.includes(dim.display_name)) return dim.display_name;
  return null;
}

/**
 * 将配置字段（field_name / display_name / alias）解析为当前展示列名。
 * 用于 tableSort、条件格式等与 Ant Design 列标题对齐。
 */
export function resolveTableColumnKey(
  fieldKey: string,
  displayColumns: string[],
  slots: {
    dimensions?: Array<{ field_name: string; display_name?: string }>;
    measures?: Array<{ field_name: string; alias?: string }>;
  },
): string | null {
  const key = fieldKey.trim();
  if (!key) return null;
  if (displayColumns.includes(key)) return key;

  for (const d of slots.dimensions ?? []) {
    const field = (d.field_name ?? '').trim();
    if (!field) continue;
    const title = tableDimensionTitle(d);
    if (field !== key && title !== key && (d.display_name?.trim() || '') !== key) continue;
    if (displayColumns.includes(title)) return title;
    const resolved = resolveDimColumn(displayColumns, d);
    if (resolved) return resolved;
  }

  for (const m of slots.measures ?? []) {
    const field = (m.field_name ?? '').trim();
    if (!field) continue;
    const title = tableMeasureTitle(m);
    if (field !== key && title !== key) continue;
    if (displayColumns.includes(title)) return title;
    if (displayColumns.includes(field)) return field;
  }

  return null;
}

/**
 * 设计器下拉：优先使用预览查询列名，否则回退配置推导的展示列名。
 */
export function resolveTableDesignerColumnOptions(
  queryColumns: string[] | undefined,
  dimensions: Array<{ field_name?: string; display_name?: string }>,
  measures: Array<{ field_name?: string; alias?: string }> | undefined,
  grouped: boolean,
): { value: string; label: string }[] {
  if (queryColumns?.length) {
    if (grouped && measures?.length) {
      const dims = dimensions
        .filter((d) => (d.field_name ?? '').trim())
        .map((d) => ({
          field_name: d.field_name!.trim(),
          display_name: d.display_name,
        }));
      const ms = measures
        .filter((m) => (m.field_name ?? '').trim())
        .map((m) => ({
          field_name: m.field_name!.trim(),
          alias: m.alias,
        }));
      const bindings = buildGroupedTableColumnBindings(queryColumns, dims, ms);
      if (bindings.length > 0) {
        const titleByDataKey = new Map(bindings.map((b) => [b.dataKey, b.title]));
        return queryColumns.map((c) => {
          const title = titleByDataKey.get(c) ?? c;
          return { value: title, label: title };
        });
      }
    }
    return queryColumns.map((c) => ({ value: c, label: c }));
  }
  return buildTableDisplayColumnOptions(dimensions, grouped ? measures : undefined);
}

/** 设计器下拉：由配置推导展示列名（无预览数据时） */
export function buildTableDisplayColumnOptions(
  dimensions: Array<{ field_name?: string; display_name?: string }>,
  measures?: Array<{ field_name?: string; alias?: string }>,
): { value: string; label: string }[] {
  const opts: { value: string; label: string }[] = [];
  const seen = new Set<string>();
  for (const d of dimensions) {
    const field = (d.field_name ?? '').trim();
    if (!field) continue;
    const title = tableDimensionTitle(d);
    if (seen.has(title)) continue;
    seen.add(title);
    opts.push({ value: title, label: title });
  }
  for (const m of measures ?? []) {
    const field = (m.field_name ?? '').trim();
    if (!field) continue;
    const title = tableMeasureTitle(m);
    if (seen.has(title)) continue;
    seen.add(title);
    opts.push({ value: title, label: title });
  }
  return opts;
}

export function formatTableQueryMetaSuffix(
  data: ChartQueryResult,
  opts: { grouped: boolean; groupCols?: string[] },
): string | undefined {
  const parts: string[] = [];
  if (opts.grouped && opts.groupCols && opts.groupCols.length > 0) {
    parts.push(`维度：${opts.groupCols.join(' / ')}`);
  }
  const rowCount = data.rowCount ?? data.rows?.length ?? 0;
  if (rowCount > 0) {
    if (data.truncated && data.rowLimit && data.rowLimit > 0) {
      parts.push(`已截断至 ${data.rowLimit} 行`);
    } else {
      parts.push(`${rowCount} 行`);
    }
  }
  return parts.length > 0 ? parts.join(' · ') : undefined;
}
