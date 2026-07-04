import { PUBLIC_PUBLISH_ALLOWED_CHART_TYPES } from '../constants/publicPublish';
import { canonicalChartType } from '../types/chart';
import type { ChartItem } from '../types/dashboard';
import { resolveChartTypeLabel } from '../plugins/charts/registry';

/** 匿名公开发布前校验：图表类型白名单 + 数据集 publishSafe。 */
export function collectAnonymousPublishIssues(
  charts: ChartItem[],
  datasetPublishSafe: ReadonlyMap<string, boolean | undefined>,
): string[] {
  const issues: string[] = [];

  for (const chart of charts) {
    const label = chart.title?.trim() || chart.id;
    const chartType = canonicalChartType(
      (chart.config?.chartType ?? chart.chartType) as string,
    );
    if (!PUBLIC_PUBLISH_ALLOWED_CHART_TYPES.has(chartType)) {
      issues.push(
        `图表「${label}」：类型「${resolveChartTypeLabel(chartType, chart.config)}」不支持匿名公开访问`,
      );
    }
    const datasetId = chart.datasetId?.trim();
    if (datasetId && datasetPublishSafe.get(datasetId) !== true) {
      issues.push(`图表「${label}」：所用数据集未标记 publish_safe`);
    }
  }

  return issues;
}

export function formatPublishReadinessIssues(issues: string[]): string {
  if (issues.length <= 4) return issues.join('；');
  return `${issues.slice(0, 4).join('；')}…等共 ${issues.length} 项`;
}
