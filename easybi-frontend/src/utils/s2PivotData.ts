import type { S2DataConfig } from '@antv/s2';
import type { ChartQueryResult, PivotChartConfig } from '../types/chart';

/** 扁平行 → S2 透视表 dataCfg */
export function toS2PivotDataCfg(
  config: PivotChartConfig,
  data: ChartQueryResult,
): S2DataConfig | null {
  const rowField = config.rows?.[0]?.field_name;
  const colField = config.columns?.[0]?.field_name;
  const measure = config.measures?.[0];
  if (!rowField || !colField || !measure) return null;

  const valueField =
    data.columns.find((c) => c === (measure.alias ?? measure.field_name)) ??
    data.columns[data.columns.length - 1];

  const rowAlias =
    data.columns.find((c) => c === (config.rows![0].display_name ?? rowField)) ?? rowField;
  const colAlias =
    data.columns.find((c) => c === (config.columns![0].display_name ?? colField)) ?? colField;

  const s2Rows = data.rows.map((r) => ({
    [rowAlias]: r[rowAlias] ?? r[rowField],
    [colAlias]: r[colAlias] ?? r[colField],
    [valueField]: Number(r[valueField] ?? 0),
  }));

  return {
    fields: {
      rows: [rowAlias],
      columns: [colAlias],
      values: [valueField],
    },
    data: s2Rows as NonNullable<S2DataConfig['data']>,
  };
}
