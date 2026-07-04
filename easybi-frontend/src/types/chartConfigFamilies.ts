/**
 * 图表配置族级类型：插件/设计器子模块收窄用；持久化/API 仍用宽 ChartConfig（chart.ts）。
 * 运行时槽位契约仍以 chartTypeRequirements 为准。
 */
import { countFilledMeasures, getChartTypeRequirement } from '../utils/chartTypeRequirements';
import type {
  BarStyleConfig,
  ChartConfig,
  ChartFilterCondition,
  ChartStyleConfig,
  ChartType,
  ComboSeriesBinding,
  FormatRule,
  GaugeStyleConfig,
  KpiCompareConfig,
  KpiStyleConfig,
  MarkLineConfig,
  PivotTotalsConfig,
  ProgressStyleConfig,
  TableSortConfig,
} from './chart';
import type { DrillConfig, JumpConfig } from './interaction';

export type ChartDimensionField = ChartConfig['dimensions'][number];
export type ChartMeasureField = ChartConfig['measures'][number];

/** 历史持久化类型；读取时 migrate 为 table */
export const LEGACY_GROUP_TABLE_CHART_TYPE = 'group_table';

export function canonicalChartType(chartType: ChartType | string | undefined): ChartType {
  if (chartType === LEGACY_GROUP_TABLE_CHART_TYPE) return 'table';
  return (chartType ?? 'bar') as ChartType;
}

/** 图表配置族（7 族覆盖 16 种 chartType） */
export type ChartFamily =
  | 'cartesian'
  | 'dim_single_metric'
  | 'metric_only'
  | 'heatmap'
  | 'table'
  | 'pivot';

export const CHART_TYPE_FAMILY: Record<ChartType, ChartFamily> = {
  bar: 'cartesian',
  line: 'cartesian',
  area: 'cartesian',
  scatter: 'cartesian',
  radar: 'cartesian',
  combo: 'cartesian',
  pie: 'dim_single_metric',
  funnel: 'dim_single_metric',
  map: 'dim_single_metric',
  wordcloud: 'dim_single_metric',
  gauge: 'metric_only',
  progress: 'metric_only',
  kpi: 'metric_only',
  heatmap: 'heatmap',
  table: 'table',
  pivot: 'pivot',
};

export type CartesianChartType = Extract<
  ChartType,
  'bar' | 'line' | 'area' | 'scatter' | 'radar' | 'combo'
>;
export type DimSingleMetricChartType = Extract<
  ChartType,
  'pie' | 'funnel' | 'map' | 'wordcloud'
>;
export type MetricOnlyChartType = Extract<ChartType, 'gauge' | 'progress' | 'kpi'>;

const CARTESIAN_TYPES: readonly CartesianChartType[] = [
  'bar',
  'line',
  'area',
  'scatter',
  'radar',
  'combo',
];

/** 交互/样式等跨族公共字段 */
export interface ChartConfigShared {
  filters?: ChartFilterCondition[];
  drillDown?: DrillConfig;
  jump?: JumpConfig;
}

/** 笛卡尔图族：维度 + 可选系列 + 多度量 */
export interface CartesianChartConfig extends ChartConfigShared {
  chartType: CartesianChartType;
  dimensions: ChartDimensionField[];
  series?: ChartDimensionField[];
  measures: ChartMeasureField[];
  style?: ChartStyleConfig;
  formatRules?: FormatRule[];
  markLines?: MarkLineConfig[];
}

export interface BarChartConfig extends CartesianChartConfig {
  chartType: 'bar';
  barStyle?: BarStyleConfig;
}

export interface ComboChartConfig extends CartesianChartConfig {
  chartType: 'combo';
  comboSeries?: ComboSeriesBinding[];
}

export type LineChartConfig = CartesianChartConfig & { chartType: 'line' };
export type AreaChartConfig = CartesianChartConfig & { chartType: 'area' };
export type ScatterChartConfig = CartesianChartConfig & { chartType: 'scatter' };
export type RadarChartConfig = CartesianChartConfig & { chartType: 'radar' };

/** 单维 + 单（或多）度量族 */
export interface DimSingleMetricChartConfig extends ChartConfigShared {
  chartType: DimSingleMetricChartType;
  dimensions: ChartDimensionField[];
  measures: ChartMeasureField[];
  style?: ChartStyleConfig;
}

export interface PieChartConfig extends DimSingleMetricChartConfig {
  chartType: 'pie';
  pieStyle?: { variant?: 'pie' | 'ring' };
}

export type FunnelChartConfig = DimSingleMetricChartConfig & { chartType: 'funnel' };
export type MapChartConfig = DimSingleMetricChartConfig & { chartType: 'map' };
export type WordcloudChartConfig = DimSingleMetricChartConfig & { chartType: 'wordcloud' };

/** 仅度量族（维度槽为空） */
export interface MetricOnlyChartConfig extends ChartConfigShared {
  chartType: MetricOnlyChartType;
  dimensions: ChartDimensionField[];
  measures: ChartMeasureField[];
}

export interface GaugeChartConfig extends MetricOnlyChartConfig {
  chartType: 'gauge';
  gauge?: GaugeStyleConfig;
}

export interface ProgressChartConfig extends MetricOnlyChartConfig {
  chartType: 'progress';
  progress?: ProgressStyleConfig;
}

export interface KpiChartConfig extends MetricOnlyChartConfig {
  chartType: 'kpi';
  kpiStyle?: KpiStyleConfig;
  kpiCompare?: KpiCompareConfig;
}

/** 热力图：固定 X(dimensions) + Y(series) + 度量 */
export interface HeatmapChartConfig extends ChartConfigShared {
  chartType: 'heatmap';
  dimensions: ChartDimensionField[];
  series: ChartDimensionField[];
  measures: ChartMeasureField[];
  style?: ChartStyleConfig;
}

/** 明细表 */
export interface TableChartConfig extends ChartConfigShared {
  chartType: 'table';
  dimensions: ChartDimensionField[];
  measures: ChartMeasureField[];
  tableSort?: TableSortConfig;
  formatRules?: FormatRule[];
}

/** 透视表 */
export interface PivotChartConfig extends ChartConfigShared {
  chartType: 'pivot';
  rows: ChartDimensionField[];
  columns: ChartDimensionField[];
  measures: ChartMeasureField[];
  dimensions?: ChartDimensionField[];
  pivotTotals?: PivotTotalsConfig;
}

/** 族级联合（插件/设计器收窄入口） */
export type ChartConfigNarrow =
  | BarChartConfig
  | LineChartConfig
  | AreaChartConfig
  | ScatterChartConfig
  | RadarChartConfig
  | ComboChartConfig
  | PieChartConfig
  | FunnelChartConfig
  | MapChartConfig
  | WordcloudChartConfig
  | GaugeChartConfig
  | ProgressChartConfig
  | KpiChartConfig
  | HeatmapChartConfig
  | TableChartConfig
  | PivotChartConfig;

/** 按 chartType 映射的收窄配置 */
export type ChartConfigFor<T extends ChartType> = Extract<ChartConfigNarrow, { chartType: T }>;

export type ChartFamilyConfig =
  | CartesianChartConfig
  | DimSingleMetricChartConfig
  | MetricOnlyChartConfig
  | HeatmapChartConfig
  | TableChartConfig
  | PivotChartConfig;

export function getChartFamily(chartType: ChartType | string): ChartFamily {
  return CHART_TYPE_FAMILY[canonicalChartType(chartType)];
}

export function isCartesianChartType(chartType: ChartType): chartType is CartesianChartType {
  return (CARTESIAN_TYPES as readonly ChartType[]).includes(chartType);
}

export function isChartType<T extends ChartType>(
  config: ChartConfig,
  chartType: T,
): config is ChartConfig & { chartType: T } {
  return config.chartType === chartType;
}

/** 在已知 chartType 时将宽配置断言为收窄类型（调用方需保证 chartType 一致） */
export function chartConfigFor<T extends ChartType>(
  config: ChartConfig,
  _chartType: T,
): ChartConfigFor<T> {
  return config as ChartConfigFor<T>;
}

export function asCartesianConfig(config: ChartConfig): CartesianChartConfig | null {
  if (!isCartesianChartType(config.chartType)) return null;
  return chartConfigFor(config, config.chartType);
}

export function asPivotConfig(config: ChartConfig): PivotChartConfig | null {
  if (config.chartType !== 'pivot') return null;
  return chartConfigFor(config, 'pivot');
}

export function asHeatmapConfig(config: ChartConfig): HeatmapChartConfig | null {
  if (config.chartType !== 'heatmap') return null;
  return chartConfigFor(config, 'heatmap');
}

export function asKpiConfig(config: ChartConfig): KpiChartConfig | null {
  if (config.chartType !== 'kpi') return null;
  return chartConfigFor(config, 'kpi');
}

export function asGaugeConfig(config: ChartConfig): GaugeChartConfig | null {
  if (config.chartType !== 'gauge') return null;
  return chartConfigFor(config, 'gauge');
}

export function asTableConfig(config: ChartConfig): TableChartConfig | null {
  if (config.chartType !== 'table') return null;
  return chartConfigFor(config, 'table');
}

export function asProgressConfig(config: ChartConfig): ProgressChartConfig | null {
  if (config.chartType !== 'progress') return null;
  return chartConfigFor(config, 'progress');
}

/** 含 ECharts style 槽位的配置（笛卡尔 / 单维指标 / 热力） */
export type ChartConfigWithStyle =
  | CartesianChartConfig
  | DimSingleMetricChartConfig
  | HeatmapChartConfig;

/** 含 markLines / 系列条件格式的笛卡尔配置 */
export type CartesianMarksConfig = CartesianChartConfig;

/** 查询结果列解析：维度 + 度量槽（笛卡尔 / 单维指标 / 热力等） */
export interface FieldBindingChartConfig {
  dimensions: ChartDimensionField[];
  series?: ChartDimensionField[];
  measures: ChartMeasureField[];
}

/** 支持点击下钻/跳转/联动的 chartType 子集 */
export type InteractionChartType = Extract<
  ChartType,
  | 'bar'
  | 'line'
  | 'area'
  | 'pie'
  | 'scatter'
  | 'radar'
  | 'funnel'
  | 'combo'
  | 'table'
  | 'map'
  | 'wordcloud'
>;

export type InteractionChartConfig = Extract<ChartConfigNarrow, { chartType: InteractionChartType }>;

export interface DimensionFieldOption {
  value: string;
  label: string;
}

/** 按族汇总维度字段（联动 / 下钻 / 跳转字段选择） */
export function listChartDimensionFields(config: ChartConfig): ChartDimensionField[] {
  const family = getChartFamily(config.chartType);
  if (family === 'cartesian' || family === 'heatmap') {
    return [...(config.dimensions ?? []), ...(config.series ?? [])];
  }
  if (family === 'pivot') {
    return [...(config.rows ?? []), ...(config.columns ?? [])];
  }
  return config.dimensions ?? [];
}

export function toDimensionFieldOptions(fields: ChartDimensionField[]): DimensionFieldOption[] {
  return fields
    .filter((d) => (d.field_name ?? '').trim())
    .map((d) => ({
      value: d.field_name,
      label: d.display_name ? `${d.display_name} (${d.field_name})` : d.field_name,
    }));
}

export function hasChartStyle(config: ChartConfig): boolean {
  return !!getChartTypeRequirement(config.chartType)?.features?.chartStyle;
}

export function asStyledChartConfig(config: ChartConfig): ChartConfigWithStyle | null {
  if (!hasChartStyle(config)) return null;
  return chartConfigFor(config, config.chartType) as ChartConfigWithStyle;
}

export function hasInteractionFeature(config: ChartConfig): boolean {
  return !!getChartTypeRequirement(config.chartType)?.features?.interaction;
}

export function asInteractionConfig(config: ChartConfig): InteractionChartConfig | null {
  if (!hasInteractionFeature(config)) return null;
  return chartConfigFor(config, config.chartType) as InteractionChartConfig;
}

export function asMapConfig(config: ChartConfig): MapChartConfig | null {
  if (config.chartType !== 'map') return null;
  return chartConfigFor(config, 'map');
}

export function asWordcloudConfig(config: ChartConfig): WordcloudChartConfig | null {
  if (config.chartType !== 'wordcloud') return null;
  return chartConfigFor(config, 'wordcloud');
}

const keepDim = (d: { field_name: string }) => (d.field_name ?? '').trim() !== '';
const keepMea = (m: { field_name: string }) => (m.field_name ?? '').trim() !== '';

/** 移除与 chartType 族/特性无关的配置键（迁移、保存 normalize） */
export function pruneForeignChartFields(config: ChartConfig): ChartConfig {
  const type = config.chartType;
  const family = getChartFamily(type);
  const next: ChartConfig = { ...config };

  if (type !== 'bar') delete next.barStyle;
  if (type !== 'pie') delete next.pieStyle;
  if (type !== 'gauge') delete next.gauge;
  if (type !== 'progress') delete next.progress;
  if (type !== 'kpi') {
    delete next.kpiCompare;
    delete next.kpiStyle;
  }
  if (type !== 'combo') delete next.comboSeries;

  if (family !== 'pivot') {
    delete next.pivotTotals;
    delete next.rows;
    delete next.columns;
  }

  if (family !== 'table') delete next.tableSort;

  if (family !== 'cartesian') delete next.markLines;

  if (family !== 'cartesian' && family !== 'table') {
    delete next.formatRules;
  }

  if (family !== 'cartesian' && family !== 'dim_single_metric' && family !== 'heatmap') {
    delete next.series;
  }

  return next;
}

/** 历史 group_table 类型迁移为统一 table */
function migrateGroupTableChartType(config: ChartConfig): ChartConfig {
  if ((config.chartType as string) !== LEGACY_GROUP_TABLE_CHART_TYPE) return config;
  return { ...config, chartType: 'table' };
}

function ensureTableMeasureAggregations(config: ChartConfig): ChartConfig {
  const measures = config.measures ?? [];
  if (measures.length === 0) return config;
  let changed = false;
  const next = measures.map((m) => {
    if (!(m.field_name ?? '').trim()) return m;
    const agg = (m.aggregation ?? '').trim().toLowerCase();
    if (agg && agg !== 'none') return m;
    changed = true;
    return { ...m, aggregation: 'sum' as const };
  });
  return changed ? { ...config, measures: next } : config;
}

/** 常见数值度量字段名（用于识别误并入显示列的度量） */
const LIKELY_MEASURE_FIELD = /^(amount|quantity|qty|price|total|count|num|sales|revenue|cost|profit|sum|value|score|rate|weight|volume)$/i;
const DATE_LIKE_FIELD = /(date|time|day|month|year)/i;

function isLikelyMeasureFieldName(fieldName: string): boolean {
  return LIKELY_MEASURE_FIELD.test(fieldName.trim());
}

function isDateLikeDimension(fieldName: string): boolean {
  return DATE_LIKE_FIELD.test(fieldName.trim());
}

/**
 * 修复历史错误保存：分组度量的 field 被 merge 进 dimensions（带 alias 作 display_name），measures 被清空。
 * 仅当存在明确分组维度 + 典型度量字段名时才还原，避免误伤多列明细表。
 */
export function repairTableMeasuresMergedIntoDimensions(config: ChartConfig): ChartConfig {
  if (getChartFamily(config.chartType) !== 'table') return config;
  if (countFilledMeasures(config.measures) > 0) return config;

  const dims = (config.dimensions ?? []).filter((d) => (d.field_name ?? '').trim());
  if (dims.length < 2 || dims.length >= 5) return config;
  if (dims.some((d) => d.dateGranularity || isDateLikeDimension(d.field_name))) return config;

  const groupingDims: ChartDimensionField[] = [];
  const mergedMeasures: ChartDimensionField[] = [];

  for (const d of dims) {
    const field = d.field_name.trim();
    const label = (d.display_name ?? '').trim();
    const looksMergedMeasure =
      isLikelyMeasureFieldName(field) && label !== '' && label !== field;
    if (looksMergedMeasure) {
      mergedMeasures.push(d);
    } else {
      groupingDims.push(d);
    }
  }

  if (mergedMeasures.length === 0 || groupingDims.length === 0) return config;

  return {
    ...config,
    dimensions: groupingDims,
    measures: mergedMeasures.map((d) => ({
      field_name: d.field_name,
      aggregation: 'sum' as const,
      alias: d.display_name ?? d.field_name,
    })),
  };
}

/** 表格有度量即分组汇总：补齐 aggregation；禁止将 measures 并入显示列 */
function migrateTableLegacyMeasures(config: ChartConfig): ChartConfig {
  if (getChartFamily(config.chartType) !== 'table') return config;
  const measures = (config.measures ?? []).filter((m) => (m.field_name ?? '').trim());
  if (measures.length === 0) return config;
  if (countFilledMeasures(config.measures) > 0) {
    return ensureTableMeasureAggregations(config);
  }
  return config;
}

/** 剔除 cell 规则中 field 为空的无效项 */
function stripInvalidFormatRules(config: ChartConfig): ChartConfig {
  const rules = config.formatRules;
  if (!rules?.length) return config;
  const next = rules.filter((r) => r.target !== 'cell' || !!r.field?.trim());
  if (next.length === rules.length) return config;
  return { ...config, formatRules: next.length ? next : undefined };
}

/** 持久化/API 读取与保存前的完整 normalize：族 prune + 空槽位 strip */
export function normalizePersistedChartConfig(
  config: ChartConfig,
  chartType?: ChartType | string,
): ChartConfig {
  const type = canonicalChartType(chartType ?? config.chartType);
  const migratedType = migrateGroupTableChartType({ ...config, chartType: type });
  const repaired = repairTableMeasuresMergedIntoDimensions(migratedType);
  const migrated = migrateTableLegacyMeasures(repaired);
  return stripEmptyFieldBindings(pruneForeignChartFields(stripInvalidFormatRules(migrated)));
}

/** 保存/查询前剔除空字段槽位（宽配置，按族保留 rows/columns/series） */
export function stripEmptyFieldBindings(config: ChartConfig): ChartConfig {
  const family = getChartFamily(config.chartType);
  const next: ChartConfig = {
    ...config,
    dimensions: (config.dimensions ?? []).filter(keepDim),
    measures: (config.measures ?? []).filter(keepMea),
  };
  if (family === 'cartesian' || family === 'dim_single_metric' || family === 'heatmap') {
    next.series = (config.series ?? []).filter(keepDim);
  }
  if (family === 'pivot') {
    next.rows = (config.rows ?? []).filter(keepDim);
    next.columns = (config.columns ?? []).filter(keepDim);
  } else {
    delete next.rows;
    delete next.columns;
  }
  return next;
}

/** 下钻读写所需字段 */
export type DrillConfigHost = Pick<
  ChartConfig,
  'chartType' | 'drillDown' | 'filters' | 'dimensions' | 'rows'
>;

/** 下钻路径首层应对齐的维度槽位 */
export function primaryDrillDimensionField(config: ChartConfig): ChartDimensionField | undefined {
  const family = getChartFamily(config.chartType);
  if (family === 'pivot') {
    return config.rows?.[0];
  }
  return config.dimensions?.[0];
}
