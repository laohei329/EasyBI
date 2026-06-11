import request, { unwrap } from './request';
import type { ApiResponse } from '../types/api';
import type { ChartConfig, ChartQueryResult } from '../types/chart';
import type { DashboardQueryBody } from '../utils/dashboardQueryFilters';

export async function queryDashboard(
  dashboardId: string,
  body: DashboardQueryBody = {},
  signal?: AbortSignal,
): Promise<ChartQueryResult[]> {
  const res = await request.post<ApiResponse<ChartQueryResult[]>>(
    `/query/dashboard/${dashboardId}`,
    body,
    { signal },
  );
  return unwrap(res);
}

/** chartConfig 可选：设计器草稿预览（未保存到库前与右侧配置联动） */
export async function queryChart(
  chartId: string,
  chartConfig?: ChartConfig,
  signal?: AbortSignal,
  runtimeFilters?: DashboardQueryBody['runtimeFilters'],
): Promise<ChartQueryResult> {
  const body: {
    chartId: string;
    chartConfig?: ChartConfig;
    runtimeFilters?: DashboardQueryBody['runtimeFilters'];
  } = { chartId };
  if (chartConfig) {
    body.chartConfig = chartConfig;
  }
  if (runtimeFilters?.length) {
    body.runtimeFilters = runtimeFilters;
  }
  const res = await request.post<ApiResponse<ChartQueryResult>>('/query/chart', body, { signal });
  return unwrap(res);
}

/** 按数据集 + 草稿 config 预览（图表尚未保存到 bi_chart） */
export async function queryChartPreview(
  params: {
    chartId?: string;
    datasetId: string;
    chartType: ChartConfig['chartType'];
    chartConfig: ChartConfig;
    runtimeFilters?: DashboardQueryBody['runtimeFilters'];
  },
  signal?: AbortSignal,
): Promise<ChartQueryResult> {
  const res = await request.post<ApiResponse<ChartQueryResult>>(
    '/query/preview',
    {
      chartId: params.chartId,
      datasetId: params.datasetId,
      chartType: params.chartType,
      chartConfig: params.chartConfig,
      runtimeFilters: params.runtimeFilters,
    },
    { signal },
  );
  return unwrap(res);
}
