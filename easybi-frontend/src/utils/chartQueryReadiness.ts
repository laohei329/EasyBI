import type { ChartConfig, ChartType } from '../types/chart';
import type { ChartItem } from '../types/dashboard';
import { formatChartConfigIssues, validateChartConfig } from './validateChartConfig';

export function resolveChartItemType(chart: Pick<ChartItem, 'chartType' | 'config'>): ChartType | undefined {
  return (chart.chartType ?? chart.config?.chartType) as ChartType | undefined;
}

/** 配置槽位/数据集校验摘要；null 表示可查询 */
export function getChartConfigValidationSummary(
  chart: Pick<ChartItem, 'chartType' | 'config' | 'datasetId'>,
  configOverride?: ChartConfig,
): string | null {
  const chartType = resolveChartItemType(chart);
  if (!chartType) return '未知图表类型';
  const config = configOverride ?? chart.config ?? { chartType };
  const issues = validateChartConfig(config, chartType, { datasetId: chart.datasetId });
  return issues.length ? formatChartConfigIssues(issues) : null;
}

export function isChartConfigQueryable(chart: Pick<ChartItem, 'chartType' | 'config' | 'datasetId'>): boolean {
  if (!chart.datasetId?.trim()) return false;
  return getChartConfigValidationSummary(chart) === null;
}
