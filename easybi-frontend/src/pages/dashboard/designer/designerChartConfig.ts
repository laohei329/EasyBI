/**
 * 设计器：宽 ChartConfig 与族级收窄类型之间的桥接（API/Store 仍为 ChartConfig）。
 * 运行时槽位契约见 chartTypeRequirements。
 */
import type { ChartConfig, ChartConfigFor, ChartType, FormatTarget } from '../../../types/chart';
import type { ChartItem } from '../../../types/dashboard';
import { chartConfigFor, getChartFamily, normalizePersistedChartConfig } from '../../../types/chart';
import { getChartTypeRequirement } from '../../../utils/chartTypeRequirements';

export function resolveChartType(chart: ChartItem): ChartType {
  return (chart.chartType ?? chart.config?.chartType) as ChartType;
}

export function defaultFormatTarget(chartType: ChartType | string | undefined): FormatTarget {
  if (!chartType) return 'series';
  return getChartFamily(chartType) === 'table' ? 'cell' : 'series';
}

export function isTableFamily(chartType: ChartType | string | undefined): boolean {
  return chartType != null && getChartFamily(chartType) === 'table';
}

export function isTabularFamily(chartType: ChartType | string | undefined): boolean {
  return isTableFamily(chartType);
}

export function formatRulesEnabled(chartType: ChartType | undefined): boolean {
  return !!getChartTypeRequirement(chartType)?.features?.formatRules;
}

export function normalizeFormChart(chart: ChartItem): ChartItem {
  const chartType = resolveChartType(chart);
  return {
    ...chart,
    chartType,
    config: normalizePersistedChartConfig(chart.config, chartType),
  };
}

/** 表单 config 按 chartType 收窄（只读推导，写入仍用宽 ChartConfig） */
export function narrowFormConfig<T extends ChartType>(
  config: ChartConfig,
  chartType: T,
): ChartConfigFor<T> {
  return chartConfigFor({ ...config, chartType }, chartType);
}

export function isCartesianFamily(chartType: ChartType | undefined): boolean {
  return chartType != null && getChartFamily(chartType) === 'cartesian';
}

export function isPivotFamily(chartType: ChartType | undefined): boolean {
  return chartType != null && getChartFamily(chartType) === 'pivot';
}

export function isMetricOnlyFamily(chartType: ChartType | undefined): boolean {
  return chartType != null && getChartFamily(chartType) === 'metric_only';
}
