import type { ChartType } from '../types/chart';

export interface SlotRequirement {
  min: number;
  max: number;
}

export interface ChartTypeFeatures {
  chartStyle?: boolean;
  chartMarks?: boolean;
  formatRules?: boolean;
  pivotTotals?: boolean;
  interaction?: boolean;
  linkage?: boolean;
}

export interface ChartTypeRequirement {
  /** 维度槽（明细表列 / X轴 / 词条等） */
  dimensions?: SlotRequirement;
  /** 系列 / 热力图 Y 轴 */
  series?: SlotRequirement;
  measures?: SlotRequirement;
  rows?: SlotRequirement;
  columns?: SlotRequirement;
  features?: ChartTypeFeatures;
  /** 组合图最少度量数 */
  comboMinMeasures?: number;
}

const UNBOUNDED = 99;

/** 各图表类型字段槽位契约（前后端语义对齐，后端见 ChartTypeRequirements.java） */
export const CHART_TYPE_REQUIREMENTS: Record<ChartType, ChartTypeRequirement> = {
  bar: {
    dimensions: { min: 1, max: 1 },
    series: { min: 0, max: 1 },
    measures: { min: 1, max: UNBOUNDED },
    features: { chartStyle: true, chartMarks: true, formatRules: true, interaction: true, linkage: true },
  },
  line: {
    dimensions: { min: 1, max: 1 },
    series: { min: 0, max: 1 },
    measures: { min: 1, max: UNBOUNDED },
    features: { chartStyle: true, chartMarks: true, formatRules: true, interaction: true, linkage: true },
  },
  area: {
    dimensions: { min: 1, max: 1 },
    series: { min: 0, max: 1 },
    measures: { min: 1, max: UNBOUNDED },
    features: { chartStyle: true, chartMarks: true, formatRules: true, interaction: true, linkage: true },
  },
  pie: {
    dimensions: { min: 1, max: 1 },
    measures: { min: 1, max: 1 },
    features: { chartStyle: true, interaction: true, linkage: true },
  },
  scatter: {
    /** v1: 分类维度 + Y 度量；v2 规划双数值轴见 plugins/charts/scatterModel.ts */
    dimensions: { min: 1, max: 1 },
    series: { min: 0, max: 1 },
    measures: { min: 1, max: UNBOUNDED },
    features: { chartStyle: true, chartMarks: true, formatRules: true, interaction: true, linkage: true },
  },
  radar: {
    dimensions: { min: 1, max: 1 },
    measures: { min: 1, max: UNBOUNDED },
    features: { chartStyle: true, interaction: true, linkage: true },
  },
  funnel: {
    dimensions: { min: 1, max: 1 },
    measures: { min: 1, max: 1 },
    features: { chartStyle: true, interaction: true, linkage: true },
  },
  combo: {
    dimensions: { min: 1, max: 1 },
    series: { min: 0, max: 1 },
    measures: { min: 2, max: UNBOUNDED },
    comboMinMeasures: 2,
    features: { chartStyle: true, chartMarks: true, formatRules: true, interaction: true, linkage: true },
  },
  gauge: {
    measures: { min: 1, max: 1 },
    features: {},
  },
  progress: {
    measures: { min: 1, max: 1 },
    features: {},
  },
  table: {
    dimensions: { min: 1, max: UNBOUNDED },
    measures: { min: 0, max: UNBOUNDED },
    features: { formatRules: true, interaction: true, linkage: true },
  },
  pivot: {
    rows: { min: 1, max: 1 },
    columns: { min: 1, max: 1 },
    measures: { min: 1, max: 1 },
    features: { pivotTotals: true },
  },
  kpi: {
    measures: { min: 1, max: 1 },
    features: {},
  },
  map: {
    dimensions: { min: 1, max: 1 },
    measures: { min: 1, max: 1 },
    features: { chartStyle: true, interaction: true, linkage: true },
  },
  heatmap: {
    dimensions: { min: 1, max: 1 },
    series: { min: 1, max: 1 },
    measures: { min: 1, max: 1 },
    features: { chartStyle: true },
  },
  wordcloud: {
    dimensions: { min: 1, max: 1 },
    measures: { min: 1, max: 1 },
    features: { chartStyle: true, interaction: true, linkage: true },
  },
};

export function getChartTypeRequirement(chartType: ChartType | string | undefined): ChartTypeRequirement | undefined {
  if (!chartType) return undefined;
  const canonical = chartType === 'group_table' ? 'table' : (chartType as ChartType);
  return CHART_TYPE_REQUIREMENTS[canonical];
}

export function countFilledDims(
  items: Array<{ field_name?: string }> | undefined,
): number {
  return (items ?? []).filter((d) => (d.field_name ?? '').trim()).length;
}

export function countFilledMeasures(
  items: Array<{ field_name?: string }> | undefined,
): number {
  return (items ?? []).filter((m) => (m.field_name ?? '').trim()).length;
}
