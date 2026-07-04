import type {
  CartesianChartConfig,
  ChartConfig,
  ChartQueryResult,
  FieldBindingChartConfig,
} from '../../types/chart';

export type DimBinding = { field_name: string; display_name?: string };

/** 在 API 列名中解析维度/系列字段（兼容 field_name 与 display_name 别名） */
export function resolveColumnKey(columns: string[], binding?: DimBinding): string | null {
  if (!binding?.field_name?.trim()) return null;
  if (columns.includes(binding.field_name)) return binding.field_name;
  if (binding.display_name && columns.includes(binding.display_name)) return binding.display_name;
  return columns.find((c) => c === binding.field_name || c === binding.display_name) ?? binding.field_name;
}

export function resolveCategoryKey(data: ChartQueryResult, config: FieldBindingChartConfig): string {
  return resolveColumnKey(data.columns, config.dimensions?.[0]) ?? data.columns[0] ?? '';
}

export function resolveSeriesKey(data: ChartQueryResult, config: CartesianChartConfig): string | null {
  const binding = config.series?.[0];
  if (!binding?.field_name?.trim()) return null;
  return resolveColumnKey(data.columns, binding);
}

export function hasSeriesDimension(
  config: Pick<CartesianChartConfig, 'series'>,
): boolean {
  return !!(config.series?.[0]?.field_name?.trim());
}

/** 统一格式化维度值（含 Jackson LocalDate 数组、ISO 字符串等） */
export function formatDimValue(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (Array.isArray(value) && value.length >= 3) {
    const [y, m, d] = value;
    const mm = String(m).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    return `${y}-${mm}-${dd}`;
  }
  if (typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if ('year' in o && 'month' in o) {
      const y = o.year;
      const m = String(o.month).padStart(2, '0');
      const day = o.day ?? o.dayOfMonth ?? 1;
      const dd = String(day).padStart(2, '0');
      return `${y}-${m}-${dd}`;
    }
  }
  return String(value);
}

export function measureSeriesName(measure?: ChartConfig['measures'][number]): string {
  if (!measure) return '数值';
  const label = measure.alias || measure.field_name || '数值';
  return String(label).trim() || '数值';
}

/** 维度/系列绑定上的自定义显示名（与 field_name 相同时不重复展示） */
export function bindingDisplayLabel(binding?: DimBinding): string | undefined {
  const field = binding?.field_name?.trim();
  if (!field) return undefined;
  const alias = binding?.display_name?.trim();
  return alias && alias !== field ? alias : undefined;
}

/** 笛卡尔图分类轴标题：主维度 display_name */
export function cartesianCategoryAxisName(config: CartesianChartConfig): string | undefined {
  return bindingDisplayLabel(config.dimensions?.[0]);
}

/** 笛卡尔图数值轴标题：单度量时用 alias */
export function cartesianValueAxisName(config: CartesianChartConfig): string | undefined {
  const measures = activeMeasures(config);
  if (measures.length !== 1) return undefined;
  const label = measureSeriesName(measures[0]);
  const field = measures[0]?.field_name?.trim();
  return field && label !== field ? label : label !== '数值' ? label : undefined;
}

export function resolveMeasureKey(
  data: ChartQueryResult,
  measure: FieldBindingChartConfig['measures'][0],
  fallbackIndex: number,
  groupingDimCount = 1,
): string {
  const alias = measure?.alias || measure?.field_name || 'value';
  const found = data.columns.find((c) => c === alias);
  if (found) return found;
  return (
    data.columns[groupingDimCount + fallbackIndex] ??
    data.columns[data.columns.length - 1] ??
    ''
  );
}

function groupingDimCount(config: CartesianChartConfig): number {
  let n = (config.dimensions ?? []).filter((d) => d.field_name?.trim()).length;
  if (hasSeriesDimension(config)) n += 1;
  return Math.max(n, 1);
}

export interface CartesianSeriesItem {
  name: string;
  type?: 'line' | 'bar' | 'scatter';
  data: number[];
}

export interface CartesianBuildResult {
  categories: string[];
  series: CartesianSeriesItem[];
}

function orderedUnique(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    if (seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}

/**
 * 将查询结果透视为 ECharts 笛卡尔图系列（X 轴维度 + 可选系列维度）。
 * 无系列维度时返回单条系列；有系列维度时按系列值拆分为多条线/柱。
 */
export function buildCartesianSeries(
  config: CartesianChartConfig,
  data: ChartQueryResult,
  options?: { seriesType?: 'line' | 'bar' | 'scatter'; measureIndex?: number },
): CartesianBuildResult {
  const categoryKey = resolveCategoryKey(data, config);
  const seriesKey = resolveSeriesKey(data, config);
  const measureIndex = options?.measureIndex ?? 0;
  const dimCount = groupingDimCount(config);
  const measureKey = resolveMeasureKey(data, config.measures[measureIndex], measureIndex, dimCount);
  const seriesType = options?.seriesType ?? 'line';
  const measureName = measureSeriesName(config.measures[measureIndex]);

  const categoryLabels = orderedUnique(
    data.rows.map((r) => formatDimValue(r[categoryKey])),
  );

  if (!seriesKey) {
    const valueByCat = new Map<string, number>();
    for (const r of data.rows) {
      valueByCat.set(formatDimValue(r[categoryKey]), Number(r[measureKey] ?? 0));
    }
    return {
      categories: categoryLabels,
      series: [
        {
          name: measureName,
          type: seriesType,
          data: categoryLabels.map((c) => valueByCat.get(c) ?? 0),
        },
      ],
    };
  }

  const seriesNames = orderedUnique(data.rows.map((r) => formatDimValue(r[seriesKey])));
  const matrix = new Map<string, Map<string, number>>();
  for (const r of data.rows) {
    const cat = formatDimValue(r[categoryKey]);
    const ser = formatDimValue(r[seriesKey]);
    if (!matrix.has(ser)) matrix.set(ser, new Map());
    matrix.get(ser)!.set(cat, Number(r[measureKey] ?? 0));
  }

  return {
    categories: categoryLabels,
    series: seriesNames.map((name) => ({
      name,
      type: seriesType,
      data: categoryLabels.map((cat) => matrix.get(name)?.get(cat) ?? 0),
    })),
  };
}

export function activeMeasures(
  config: Pick<CartesianChartConfig, 'measures'>,
): ChartConfig['measures'] {
  return (config.measures ?? []).filter((m) => (m.field_name ?? '').trim() !== '');
}

/** 系列维度或多度量时需展示图例 */
export function shouldShowCartesianLegend(
  config: Pick<CartesianChartConfig, 'series' | 'measures'>,
): boolean {
  return hasSeriesDimension(config) || activeMeasures(config).length > 1;
}

/**
 * 笛卡尔图完整数据：支持系列维度拆分 + 多度量并列（帆软：图例可同时含系列值与指标名）。
 */
export function buildCartesianChartData(
  config: CartesianChartConfig,
  data: ChartQueryResult,
  options?: { seriesType?: 'line' | 'bar' | 'scatter' },
): CartesianBuildResult {
  const measures = activeMeasures(config);
  if (measures.length === 0) {
    return { categories: [], series: [] };
  }
  if (measures.length === 1) {
    return buildCartesianSeries(config, data, options);
  }

  const multiSeries = hasSeriesDimension(config);
  const first = buildCartesianSeries(config, data, { ...options, measureIndex: 0 });
  const merged: CartesianSeriesItem[] = [];

  for (let i = 0; i < measures.length; i++) {
    const { series } = buildCartesianSeries(config, data, { ...options, measureIndex: i });
    const measureLabel = measureSeriesName(measures[i]);
    for (const s of series) {
      const splitBySeries = multiSeries || series.length > 1;
      merged.push({
        name: splitBySeries ? `${s.name} · ${measureLabel}` : measureLabel,
        type: options?.seriesType,
        data: s.data,
      });
    }
  }

  return { categories: first.categories, series: merged };
}
