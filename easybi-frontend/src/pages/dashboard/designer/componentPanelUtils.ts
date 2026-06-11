import type { ChartConfig, ChartType } from '../../../types/chart';
import type { FilterConfig } from '../../../types/dashboard';

export interface ChartButtonItem {
  key: string;
  label: string;
  type: ChartType;
  configPatch?: Partial<ChartConfig>;
}

export interface ChartPluginLike {
  type: ChartType;
  label: string;
}

export interface FilterPresetItem {
  label: string;
  config: FilterConfig;
}

export interface DatasetFieldLike {
  fieldName: string;
  displayName?: string;
  fieldRole?: string;
}

/** 左侧组件面板：图表按钮列表（柱/条形拆成两项） */
export function buildChartButtonItems(plugins: ChartPluginLike[]): ChartButtonItem[] {
  const items: ChartButtonItem[] = [];
  for (const p of plugins) {
    if (p.type === 'bar') {
      items.push({
        key: 'bar-v',
        label: '柱状图',
        type: 'bar',
        configPatch: { barStyle: { orientation: 'vertical' } },
      });
      items.push({
        key: 'bar-h',
        label: '条形图',
        type: 'bar',
        configPatch: { barStyle: { orientation: 'horizontal' } },
      });
    } else {
      items.push({ key: p.type, label: p.label, type: p.type });
    }
  }
  return items;
}

export function filterPresetConfig(
  label: string,
  filterType: FilterConfig['filterType'],
  fieldName: string,
  fieldLabel: string,
  defaultDatasetId: string,
  extra?: Partial<FilterConfig>,
): FilterPresetItem {
  return {
    label,
    config: {
      fieldName,
      label: fieldLabel,
      filterType,
      datasetId: defaultDatasetId,
      ...extra,
    },
  };
}

/** 根据数据集字段生成筛选器预设（与 ComponentPanel 展示逻辑一致） */
export function buildFilterPresetsFromFields(
  defaultDatasetId: string,
  dimensionFields: DatasetFieldLike[],
  measureFields: DatasetFieldLike[],
): FilterPresetItem[] {
  if (!defaultDatasetId || dimensionFields.length === 0) return [];

  const [f0, f1, f2] = dimensionFields;
  const m0 = measureFields[0];
  const presets: FilterPresetItem[] = [];

  if (f0) {
    presets.push(
      filterPresetConfig('下拉筛选', 'select', f0.fieldName, f0.displayName ?? f0.fieldName, defaultDatasetId),
      filterPresetConfig('树形筛选', 'tree', f0.fieldName, f0.displayName ?? f0.fieldName, defaultDatasetId),
    );
  }
  if (f1) {
    presets.push(
      filterPresetConfig(
        '日期区间',
        'dateRange',
        f1.fieldName,
        f1.displayName ?? f1.fieldName,
        defaultDatasetId,
      ),
    );
  }
  if (m0) {
    presets.push(
      filterPresetConfig(
        '数值区间',
        'range',
        m0.fieldName,
        m0.displayName ?? m0.fieldName,
        defaultDatasetId,
        { rangeVariant: 'input' },
      ),
      filterPresetConfig(
        '滑块筛选',
        'range',
        m0.fieldName,
        m0.displayName ?? m0.fieldName,
        defaultDatasetId,
        { rangeVariant: 'slider' },
      ),
    );
  }
  const productField = f2 ?? f1 ?? f0;
  if (productField) {
    presets.push(
      filterPresetConfig(
        '按钮组筛选',
        'button',
        productField.fieldName,
        productField.displayName ?? productField.fieldName,
        defaultDatasetId,
      ),
      filterPresetConfig(
        '文本输入筛选',
        'input',
        productField.fieldName,
        productField.displayName ?? productField.fieldName,
        defaultDatasetId,
      ),
    );
  }
  return presets;
}

export function pickPresetDimensionFields(fields: DatasetFieldLike[], limit = 5): DatasetFieldLike[] {
  return fields.filter((f) => f.fieldRole !== 'measure').slice(0, limit);
}

export function pickPresetMeasureFields(fields: DatasetFieldLike[], limit = 3): DatasetFieldLike[] {
  return fields.filter((f) => f.fieldRole === 'measure').slice(0, limit);
}
