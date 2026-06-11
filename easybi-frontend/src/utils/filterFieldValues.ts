import { fetchDatasetFieldValues, type FieldValuesOptions } from '../api/dataset';
import { queryChartPreview } from '../api/query';
import type { FieldValueItem, FieldValuesResult } from '../types/dataset';
import type { FilterCascadeQuery } from './filterCascade';

function cellValue(row: Record<string, unknown>, fieldName: string): unknown {
  if (fieldName in row) return row[fieldName];
  const lower = fieldName.toLowerCase();
  for (const [k, v] of Object.entries(row)) {
    if (k.toLowerCase() === lower) return v;
  }
  return undefined;
}

function toFieldValuesOptions(
  parentField?: string,
  cascade?: FilterCascadeQuery | null,
): FieldValuesOptions | undefined {
  const opts: FieldValuesOptions = {};
  if (parentField) opts.parentField = parentField;
  if (cascade?.cascadeField) {
    opts.cascadeField = cascade.cascadeField;
    if (cascade.cascadeValues?.length) {
      opts.cascadeValues = cascade.cascadeValues;
    } else if (cascade.cascadeValue) {
      opts.cascadeValue = cascade.cascadeValue;
    }
  }
  return Object.keys(opts).length ? opts : undefined;
}

/** 明细表预览提取去重值（兼容未部署 field-values 接口的后端） */
export async function fetchFilterFieldValuesFallback(
  datasetId: string,
  fieldName: string,
  cascade?: FilterCascadeQuery | null,
): Promise<FieldValuesResult> {
  const result = await queryChartPreview({
    datasetId,
    chartType: 'table',
    chartConfig: {
      chartType: 'table',
      dimensions: [{ field_name: fieldName, display_name: fieldName }],
      measures: [],
      filters: (cascade?.cascadeField
        ? cascade.cascadeValues?.length
          ? [{ field_name: cascade.cascadeField, op: 'in' as const, values: cascade.cascadeValues }]
          : cascade.cascadeValue
            ? [{ field_name: cascade.cascadeField, op: 'eq' as const, value: cascade.cascadeValue }]
            : undefined
        : undefined) as import('../types/chart').ChartFilterCondition[] | undefined,
    },
  });
  const seen = new Set<string>();
  const values: FieldValueItem[] = [];
  for (const row of result.rows ?? []) {
    const raw = cellValue(row, fieldName);
    if (raw == null) continue;
    const value = String(raw).trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    values.push({ value });
  }
  values.sort((a, b) => a.value.localeCompare(b.value, 'zh-CN'));
  return { values, elapsedMs: result.queryTimeMs ?? 0 };
}

/** 优先专用接口，失败时回退到图表预览查询 */
export async function loadFilterFieldValues(
  datasetId: string,
  fieldName: string,
  parentField?: string,
  cascade?: FilterCascadeQuery | null,
): Promise<FieldValuesResult> {
  const options = toFieldValuesOptions(parentField, cascade);
  try {
    return await fetchDatasetFieldValues(datasetId, fieldName, options);
  } catch (primary) {
    if (parentField || cascade) throw primary;
    return fetchFilterFieldValuesFallback(datasetId, fieldName);
  }
}
