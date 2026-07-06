import type { ChartType } from '../types/chart';
import type { ChartItem, DashboardLayout, FilterConfig } from '../types/dashboard';
import { migrateChartItem, migrateFilterConfig } from './configMigrationCore';
import { iterateFilterWidgets } from './dashboardLayoutUtils';
import { validateChartConfig, validateForeignChartFields } from './validateChartConfig';
import { validateFilterConfig } from './validateFilterConfig';
import { validateLayoutWidgets } from './validateLayoutWidget';

/** 保存前收集仪表盘内全部配置问题（非空则阻断保存） */
export function collectDashboardValidationIssues(
  charts: ChartItem[],
  layout: DashboardLayout,
): string[] {
  const issues: string[] = [];

  for (const c of charts) {
    const chartType = (c.chartType ?? c.config?.chartType) as ChartType;
    const label = c.title?.trim() || c.id;
    if (c.chartType && c.config?.chartType && c.chartType !== c.config.chartType) {
      issues.push(`图表「${label}」：chartType 与 config.chartType 不一致`);
    }
    const rawConfig = { ...c.config, chartType };
    for (const i of validateForeignChartFields(rawConfig, chartType)) {
      issues.push(`图表「${label}」：${i.message}`);
    }
    const migrated = migrateChartItem(c);
    const chartIssues = validateChartConfig(migrated.config, chartType, {
      datasetId: migrated.datasetId,
    });
    for (const i of chartIssues) {
      issues.push(`图表「${label}」：${i.message}`);
    }
  }

  iterateFilterWidgets(layout, (w) => {
    if (!w.config) return;
    const fc = migrateFilterConfig(w.config as FilterConfig);
    const filterIssues = validateFilterConfig(fc);
    const fl = fc.label ?? fc.fieldName ?? w.id;
    for (const i of filterIssues) {
      issues.push(`筛选器「${fl}」：${i.message}`);
    }
  });

  for (const i of validateLayoutWidgets(layout, charts)) {
    issues.push(i.message);
  }

  return issues;
}

export function formatDashboardValidationIssues(issues: string[]): string {
  if (issues.length <= 5) return issues.join('；');
  return `${issues.slice(0, 5).join('；')}…等共 ${issues.length} 项`;
}
