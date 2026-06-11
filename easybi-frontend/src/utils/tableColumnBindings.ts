export interface TableColumnBinding {
  title: string;
  dataKey: string;
}

function pickColumnKey(columns: string[], candidates: string[]): string | null {
  for (const c of candidates) {
    if (c && columns.includes(c)) return c;
  }
  return null;
}

/** 分组表：维度/度量配置 → 展示列（title）与查询结果列（dataKey）映射 */
export function buildGroupedTableColumnBindings(
  dataColumns: string[],
  dimensions: Array<{ field_name: string; display_name?: string }>,
  measures: Array<{ field_name: string; alias?: string }>,
): TableColumnBinding[] {
  const bindings: TableColumnBinding[] = [];
  const used = new Set<string>();

  for (const d of dimensions) {
    const field = (d.field_name ?? '').trim();
    if (!field) continue;
    const title = (d.display_name?.trim() || field).trim();
    const dataKey = pickColumnKey(dataColumns, [title, field]);
    if (!dataKey) continue;
    bindings.push({ title, dataKey });
    used.add(dataKey);
  }

  for (const m of measures) {
    const field = (m.field_name ?? '').trim();
    if (!field) continue;
    const title = (m.alias?.trim() || field).trim();
    const dataKey = pickColumnKey(dataColumns, [title, field]);
    if (!dataKey) continue;
    bindings.push({ title, dataKey });
    used.add(dataKey);
  }

  for (const c of dataColumns) {
    if (!used.has(c)) {
      bindings.push({ title: c, dataKey: c });
    }
  }
  return bindings;
}

/** 将查询结果列值映射到展示列名（兼容 alias 与 field_name 不一致） */
export function remapRowsToTableColumnBindings(
  rows: Record<string, unknown>[],
  bindings: TableColumnBinding[],
): Record<string, unknown>[] {
  if (bindings.length === 0) return rows;
  return rows.map((row) => {
    const next: Record<string, unknown> = { ...row };
    for (const b of bindings) {
      if (b.dataKey in row) {
        next[b.title] = row[b.dataKey];
      }
    }
    return next;
  });
}
