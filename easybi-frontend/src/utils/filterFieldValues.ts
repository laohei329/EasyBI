import { fetchDatasetFieldValues, type FieldValuesOptions } from '../api/dataset';
import type { FieldValuesResult } from '../types/dataset';
import type { FilterCascadeQuery } from './filterCascade';

export type FilterFieldValuesLoader = (
  datasetId: string,
  fieldName: string,
  parentField?: string,
  cascade?: FilterCascadeQuery | null,
) => Promise<FieldValuesResult>;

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

/** 数据集 field-values 专用接口（仪表盘场景请注入 scoped loader）。 */
export async function loadFilterFieldValues(
  datasetId: string,
  fieldName: string,
  parentField?: string,
  cascade?: FilterCascadeQuery | null,
): Promise<FieldValuesResult> {
  const options = toFieldValuesOptions(parentField, cascade);
  return fetchDatasetFieldValues(datasetId, fieldName, options);
}
