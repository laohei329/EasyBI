import type { ChartConfig } from '../types/chart';
import { listChartDimensionFields } from '../types/chart';
import type { DatasetField } from '../types/dataset';
import type { DimensionFieldOption } from '../types/chartConfigFamilies';

/** 去掉历史错误保存的下拉 label，如「地区 (region)」。 */
export function stripLegacyOptionLabel(fieldName: string, label?: string): string | undefined {
  const raw = label?.trim();
  if (!raw) return undefined;
  const legacySuffix = ` (${fieldName})`;
  if (raw.endsWith(legacySuffix)) {
    const stripped = raw.slice(0, -legacySuffix.length).trim();
    return stripped || undefined;
  }
  return raw;
}

/**
 * 维度展示名：图表槽位别名 > 数据集元数据 > 字段名。
 * 下钻、联动、跳转等场景统一走此解析，不在 drillDown.levels 里重复落库。
 */
export function resolveChartDimensionDisplayName(
  config: ChartConfig,
  fieldName: string,
  datasetFields?: DatasetField[],
): string {
  const field = fieldName.trim();
  if (!field) return field;

  const fromSlot = listChartDimensionFields(config).find((d) => d.field_name === field);
  const slotAlias = fromSlot?.display_name?.trim();
  if (slotAlias) return slotAlias;

  const fromDataset = datasetFields
    ?.find((f) => f.fieldName === field)
    ?.displayName?.trim();
  if (fromDataset) return fromDataset;

  return field;
}

/** 下钻路径下拉：选项来自数据集维度字段，展示名运行时解析。 */
export function buildDrillPathFieldOptions(
  config: ChartConfig,
  datasetFields: DatasetField[],
): DimensionFieldOption[] {
  const seen = new Set<string>();
  const opts: DimensionFieldOption[] = [];
  for (const f of datasetFields) {
    if (f.fieldRole === 'measure') continue;
    const field = f.fieldName?.trim();
    if (!field || seen.has(field)) continue;
    seen.add(field);
    const title = resolveChartDimensionDisplayName(config, field, datasetFields);
    opts.push({
      value: field,
      label: title === field ? field : `${title} (${field})`,
    });
  }
  return opts;
}
