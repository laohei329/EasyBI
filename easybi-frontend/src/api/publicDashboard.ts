import { normalizeDashboardDetail } from '../utils/configMigration';
import { unwrap } from './request';
import axios from 'axios';
import type { ApiResponse } from '../types/api';
import type { DashboardDetail } from '../types/dashboard';
import type { ChartQueryResult } from '../types/chart';
import type { DashboardQueryBody } from '../utils/dashboardQueryFilters';

const publicClient = axios.create({
  baseURL: '/api/v1',
  timeout: 60_000,
  withCredentials: true,
});

export async function fetchPublicDashboard(publishToken: string): Promise<DashboardDetail> {
  const res = await publicClient.get<ApiResponse<DashboardDetail>>(
    `/public/dashboards/${publishToken}`,
  );
  return normalizeDashboardDetail(unwrap(res));
}

export async function queryPublicDashboard(
  publishToken: string,
  body: DashboardQueryBody = {},
): Promise<ChartQueryResult[]> {
  const res = await publicClient.post<ApiResponse<ChartQueryResult[]>>(
    `/public/dashboards/${publishToken}/query`,
    body,
  );
  return unwrap(res);
}
