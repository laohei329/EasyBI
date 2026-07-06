import { normalizeDashboardDetail } from '../utils/configMigration';
import request, { unwrap } from './request';
import type { ApiResponse } from '../types/api';
import type { DashboardDetail } from '../types/dashboard';
import type { ChartQueryResult } from '../types/chart';
import type { FieldValuesResult } from '../types/dataset';
import type { DashboardQueryBody } from '../utils/dashboardQueryFilters';
import type { DashboardQueryScopeOptions } from '../utils/dashboardQueryScope';
import type { FieldValuesOptions } from './dataset';

export type PublicFieldValuesScope = Pick<
  DashboardQueryScopeOptions,
  'tabActiveKeys' | 'viewportWidth' | 'layoutMode'
>;

export async function fetchPublicDashboard(publishToken: string): Promise<DashboardDetail> {
  const res = await request.get<ApiResponse<DashboardDetail>>(
    `/public/dashboards/${publishToken}`,
  );
  return normalizeDashboardDetail(unwrap(res));
}

export async function queryPublicDashboard(
  publishToken: string,
  body: DashboardQueryBody = {},
): Promise<ChartQueryResult[]> {
  const res = await request.post<ApiResponse<ChartQueryResult[]>>(
    `/public/dashboards/${publishToken}/query`,
    body,
  );
  return unwrap(res);
}

export async function fetchPublicFieldValues(
  publishToken: string,
  datasetId: string,
  fieldName: string,
  options?: FieldValuesOptions,
  scope?: PublicFieldValuesScope,
): Promise<FieldValuesResult> {
  const params: Record<string, string | string[] | number> = {};
  if (options?.parentField) params.parentField = options.parentField;
  if (options?.cascadeField) params.cascadeField = options.cascadeField;
  if (options?.cascadeValue) params.cascadeValue = options.cascadeValue;
  if (options?.cascadeValues?.length) params.cascadeValues = options.cascadeValues;
  if (scope?.tabActiveKeys && Object.keys(scope.tabActiveKeys).length > 0) {
    params.tabActiveKeys = JSON.stringify(scope.tabActiveKeys);
  }
  if (scope?.viewportWidth != null) params.viewportWidth = scope.viewportWidth;
  if (scope?.layoutMode) params.layoutMode = scope.layoutMode;
  const res = await request.get<ApiResponse<FieldValuesResult>>(
    `/public/dashboards/${publishToken}/datasets/${datasetId}/fields/${encodeURIComponent(fieldName)}/values`,
    { params: Object.keys(params).length ? params : undefined },
  );
  return unwrap(res);
}
