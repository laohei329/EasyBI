import type { ChartType } from '../types/chart';

/** 与后端 ChartTypes.PUBLIC_ALLOWED 对齐：匿名公开页允许的图表类型。 */
export const PUBLIC_PUBLISH_ALLOWED_CHART_TYPES: ReadonlySet<ChartType> = new Set([
  'bar',
  'line',
  'area',
  'pie',
  'scatter',
  'radar',
  'funnel',
  'combo',
  'gauge',
  'progress',
  'kpi',
  'map',
  'heatmap',
  'wordcloud',
]);

export const EXPORT_TASKS_PATH = '/export/tasks';
