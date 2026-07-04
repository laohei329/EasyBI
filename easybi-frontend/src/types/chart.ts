export type ChartType =
  | 'bar'
  | 'line'
  | 'area'
  | 'pie'
  | 'scatter'
  | 'radar'
  | 'funnel'
  | 'combo'
  | 'gauge'
  | 'progress'
  | 'table'
  | 'pivot'
  | 'kpi'
  | 'map'
  | 'heatmap'
  | 'wordcloud';

export type BarOrientation = 'vertical' | 'horizontal';

export interface BarStyleConfig {
  orientation?: BarOrientation;
}

export type FormatTarget = 'cell' | 'series';

/** 统一条件格式规则（表格单元格 / 图表系列） */
export interface FormatRule {
  target: FormatTarget;
  /** target=cell 时必填 */
  field?: string;
  /** target=series 时度量序号，默认 0 */
  measureIndex?: number;
  op: 'gt' | 'gte' | 'lt' | 'lte' | 'eq';
  value: number;
  color?: string;
  /** 仅 cell */
  background?: string;
}

export interface GaugeStyleConfig {
  min?: number;
  max?: number;
  unit?: string;
}

export interface ProgressStyleConfig {
  max?: number;
  showPercent?: boolean;
}

/** 组合图：度量与系列类型、Y 轴绑定 */
export interface ComboSeriesBinding {
  measureIndex: number;
  seriesType: 'bar' | 'line';
  yAxisIndex?: 0 | 1;
}

export interface ChartFilterCondition {
  field_name: string;
  op?: 'eq' | 'between' | 'in';
  value: string;
  value_to?: string;
  values?: string[];
}

export interface ChartStyleConfig {
  showLegend?: boolean;
  legendPosition?: 'top' | 'bottom' | 'left' | 'right';
  colorPalette?: string[];
  titleAlign?: 'left' | 'center' | 'right';
}

/** 明细表 / 分组表默认排序 */
export interface TableSortConfig {
  field: string;
  order: 'asc' | 'desc';
}

import type { DrillConfig, JumpConfig } from './interaction';

/**
 * 持久化 / API / Store 使用的宽配置：各 chartType 专用字段可并存。
 * 插件与设计器子模块请用 {@link ChartConfigFor}、族级类型（`chartConfigFamilies.ts`）收窄；
 * 槽位与特性开关仍以 `chartTypeRequirements` 为运行时单一契约。
 */
export interface ChartConfig {
  chartType: ChartType;
  drillDown?: DrillConfig;
  jump?: JumpConfig;
  style?: ChartStyleConfig;
  dimensions: Array<{ field_name: string; display_name?: string; dateGranularity?: 'day' | 'month' | 'year' }>;
  /** 系列/图例维度（柱/线/组合等笛卡尔图，与 dimensions[0] 组成 GROUP BY） */
  series?: Array<{ field_name: string; display_name?: string }>;
  /** 透视表行维度 */
  rows?: Array<{ field_name: string; display_name?: string }>;
  /** 透视表列维度 */
  columns?: Array<{ field_name: string; display_name?: string }>;
  measures: Array<{
    field_name: string;
    aggregation?: string;
    alias?: string;
  }>;
  filters?: ChartFilterCondition[];
  /** 组合图双轴系列配置；缺省时第 1 度量柱 + 第 2 度量线 */
  comboSeries?: ComboSeriesBinding[];
  gauge?: GaugeStyleConfig;
  progress?: ProgressStyleConfig;
  tableSort?: TableSortConfig;
  /** 饼图样式：ring 为环图（帆软环图） */
  pieStyle?: { variant?: 'pie' | 'ring' };
  /** 柱/条形图方向（vertical=柱状图，horizontal=条形图） */
  barStyle?: BarStyleConfig;
  /** KPI 外观（对齐帆软指标卡：固定字号、内边距、对齐） */
  kpiStyle?: KpiStyleConfig;
  /** KPI 同环比对比 */
  kpiCompare?: KpiCompareConfig;
  /** 统一条件格式（表格 cell / 图表 series） */
  formatRules?: FormatRule[];
  /** ECharts 预警线 */
  markLines?: MarkLineConfig[];
  /** 透视表小计/合计 */
  pivotTotals?: PivotTotalsConfig;
}

/** KPI 富文本模板预设 */
export type KpiTemplatePreset = 'main-sub-1' | 'main-sub-2' | 'minimal';

/** KPI 指标卡外观 */
export interface KpiStyleConfig {
  /** 帆软主副指标模板预设 */
  template?: KpiTemplatePreset;
  /** 固定主值字号（帆软「固定字体大小」，默认 true） */
  fixedValueFontSize?: boolean;
  /** 固定字号时主值 px */
  valueFontSize?: number;
  /** 组件内边距 px（四边相同，默认 10） */
  padding?: number;
  /** 内容对齐（默认 left，对齐帆软主副指标） */
  align?: 'left' | 'center' | 'right';
  /** 副指标（同环比）字号 px */
  compareFontSize?: number;
  /** 副指标上涨色 */
  compareColorUp?: string;
  /** 副指标下跌色 */
  compareColorDown?: string;
  /** 副指标持平色 */
  compareColorFlat?: string;
}

/** KPI 同比/环比 */
export interface KpiCompareConfig {
  enabled?: boolean;
  /** yoy=同比 mom=环比 */
  type?: 'yoy' | 'mom';
  /** 对比粒度：day=日 month=月 year=年（同比/环比均适用） */
  period?: 'day' | 'month' | 'year';
  /** 用于划分周期的日期字段 */
  dateField?: string;
}

export interface MarkLineConfig {
  value: number;
  label?: string;
  color?: string;
}

export interface ChartSeriesFormatRule {
  measureIndex?: number;
  op: 'gt' | 'gte' | 'lt' | 'lte' | 'eq';
  value: number;
  color?: string;
}

export interface PivotTotalsConfig {
  rowSubTotal?: boolean;
  rowGrandTotal?: boolean;
  colSubTotal?: boolean;
  colGrandTotal?: boolean;
}

export interface ConditionFormatRule {
  field: string;
  op: 'gt' | 'gte' | 'lt' | 'lte' | 'eq';
  value: number;
  color?: string;
  background?: string;
}

export interface ChartQueryResult {
  chartId: string;
  columns: string[];
  rows: Record<string, unknown>[];
  queryTimeMs: number;
  cacheHit: boolean;
  /** 非空表示该图表查询失败，其余字段为空或默认值 */
  error?: string | null;
  /** 设计器：配置槽位未填完，未发起 API 查询 */
  configIncomplete?: boolean;
  /** 返回行数（与 rows.length 一致，由 API 填充） */
  rowCount?: number;
  /** 本次查询应用的行数上限 */
  rowLimit?: number;
  /** 是否已达行数上限 */
  truncated?: boolean;
}

export type {
  AreaChartConfig,
  BarChartConfig,
  CartesianChartConfig,
  CartesianChartType,
  ChartConfigFor,
  ChartConfigNarrow,
  ChartConfigShared,
  ChartDimensionField,
  ChartFamily,
  ChartFamilyConfig,
  ChartMeasureField,
  ComboChartConfig,
  DimSingleMetricChartConfig,
  DimSingleMetricChartType,
  FunnelChartConfig,
  GaugeChartConfig,
  HeatmapChartConfig,
  KpiChartConfig,
  LineChartConfig,
  MapChartConfig,
  MetricOnlyChartConfig,
  MetricOnlyChartType,
  PieChartConfig,
  PivotChartConfig,
  RadarChartConfig,
  ScatterChartConfig,
  TableChartConfig,
  WordcloudChartConfig,
  ChartConfigWithStyle,
  CartesianMarksConfig,
  DimensionFieldOption,
  DrillConfigHost,
  FieldBindingChartConfig,
  InteractionChartConfig,
  InteractionChartType,
} from './chartConfigFamilies';

export {
  CHART_TYPE_FAMILY,
  LEGACY_GROUP_TABLE_CHART_TYPE,
  canonicalChartType,
  asCartesianConfig,
  asGaugeConfig,
  asHeatmapConfig,
  asKpiConfig,
  asPivotConfig,
  asProgressConfig,
  asTableConfig,
  chartConfigFor,
  getChartFamily,
  isCartesianChartType,
  isChartType,
  stripEmptyFieldBindings,
  normalizePersistedChartConfig,
  listChartDimensionFields,
  toDimensionFieldOptions,
  asStyledChartConfig,
  primaryDrillDimensionField,
  asInteractionConfig,
  asMapConfig,
  asWordcloudConfig,
} from './chartConfigFamilies';
