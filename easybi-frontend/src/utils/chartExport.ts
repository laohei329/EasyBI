import type { DashboardQueryBody } from './dashboardQueryFilters';

/** 单图导出：携带当前仪表盘筛选与下钻覆盖 */
export function buildChartExportBody(
  chartId: string,
  queryBody: DashboardQueryBody,
): Pick<DashboardQueryBody, 'runtimeFilters' | 'chartFilters' | 'chartConfigOverrides'> {
  const overrides = queryBody.chartConfigOverrides;
  return {
    runtimeFilters: queryBody.runtimeFilters,
    chartFilters: queryBody.chartFilters,
    chartConfigOverrides:
      overrides?.[chartId] != null ? { [chartId]: overrides[chartId] } : undefined,
  };
}
