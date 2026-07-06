import { fetchSession } from './auth';
import request, { readCsrfToken, unwrap } from './request';
import { ensureCsrfToken } from './requestCsrf';
import {
  normalizeDashboardDetail,
  normalizeDashboardForSave,
  normalizeLayoutForSave,
} from '../utils/configMigration';
import type { ApiResponse } from '../types/api';
import type {
  DashboardCreateRequest,
  DashboardDetail,
  DashboardLayoutPatchRequest,
  DashboardSaveRequest,
  DashboardSummary,
  DashboardTrashSummary,
  DashboardVersionSummary,
  PublishRequest,
  PublishResponse,
  VersionResponse,
} from '../types/dashboard';
import type { FieldValuesResult } from '../types/dataset';
import type { FieldValuesOptions } from './dataset';
import type { DashboardQueryScopeOptions } from '../utils/dashboardQueryScope';

export type DashboardFieldValuesScope = Pick<
  DashboardQueryScopeOptions,
  'tabActiveKeys' | 'viewportWidth' | 'layoutMode'
>;

export async function fetchDashboards(): Promise<DashboardSummary[]> {
  const res = await request.get<ApiResponse<DashboardSummary[]>>('/dashboards');
  return unwrap(res);
}

export async function fetchDashboard(id: string): Promise<DashboardDetail> {
  const res = await request.get<ApiResponse<DashboardDetail>>(`/dashboards/${id}`);
  return normalizeDashboardDetail(unwrap(res));
}

export async function fetchDashboardFieldValues(
  dashboardId: string,
  datasetId: string,
  fieldName: string,
  options?: FieldValuesOptions,
  scope?: DashboardFieldValuesScope,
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
    `/dashboards/${dashboardId}/datasets/${datasetId}/fields/${encodeURIComponent(fieldName)}/values`,
    { params: Object.keys(params).length ? params : undefined },
  );
  return unwrap(res);
}

export async function createDashboard(body: DashboardCreateRequest): Promise<VersionResponse> {
  const res = await request.post<ApiResponse<VersionResponse>>('/dashboards', body);
  return unwrap(res);
}

export async function saveDashboard(id: string, body: DashboardSaveRequest): Promise<VersionResponse> {
  const res = await request.put<ApiResponse<VersionResponse>>(
    `/dashboards/${id}`,
    normalizeDashboardForSave(body),
  );
  return unwrap(res);
}

/** 仅更新布局（拖拽），不 upsert chart */
export async function patchDashboardLayout(
  id: string,
  body: DashboardLayoutPatchRequest,
): Promise<VersionResponse> {
  const res = await request.patch<ApiResponse<VersionResponse>>(`/dashboards/${id}/layout`, {
    version: body.version,
    layoutConfig: normalizeLayoutForSave(body.layoutConfig),
  });
  return unwrap(res);
}

/** 设计器挂载时预热 CSRF，供 beforeunload keepalive 使用。 */
export async function warmDashboardCsrfToken(): Promise<boolean> {
  return ensureCsrfToken(readCsrfToken, () => fetchSession());
}

/** 页面关闭时使用 keepalive 发送布局 PATCH（浏览器不等待响应）。须先 warmDashboardCsrfToken。 */
export function patchDashboardLayoutKeepalive(
  id: string,
  body: DashboardLayoutPatchRequest,
): void {
  const csrf = readCsrfToken();
  if (!csrf) {
    console.warn('layout keepalive skipped: CSRF token missing');
    return;
  }
  const payload = JSON.stringify({
    version: body.version,
    layoutConfig: normalizeLayoutForSave(body.layoutConfig),
  });
  void fetch(`/api/v1/dashboards/${id}/layout`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(csrf ? { 'X-XSRF-TOKEN': csrf } : {}),
    },
    credentials: 'include',
    body: payload,
    keepalive: true,
  });
}

export async function publishDashboard(
  id: string,
  body?: PublishRequest,
): Promise<PublishResponse> {
  const res = await request.post<ApiResponse<PublishResponse>>(`/dashboards/${id}/publish`, body ?? {});
  return unwrap(res);
}

export async function rotatePublishToken(
  id: string,
  body?: PublishRequest,
): Promise<PublishResponse> {
  const res = await request.post<ApiResponse<PublishResponse>>(
    `/dashboards/${id}/publish-token/rotate`,
    body ?? {},
  );
  return unwrap(res);
}

export async function unpublishDashboard(id: string): Promise<VersionResponse> {
  const res = await request.post<ApiResponse<VersionResponse>>(`/dashboards/${id}/unpublish`);
  return unwrap(res);
}

export async function fetchDashboardVersions(id: string): Promise<DashboardVersionSummary[]> {
  const res = await request.get<ApiResponse<DashboardVersionSummary[]>>(`/dashboards/${id}/versions`);
  return unwrap(res);
}

export async function rollbackDashboard(id: string, version: number): Promise<VersionResponse> {
  const res = await request.post<ApiResponse<VersionResponse>>(
    `/dashboards/${id}/versions/${version}/rollback`,
  );
  return unwrap(res);
}

export async function deleteDashboard(id: string): Promise<void> {
  const res = await request.delete<ApiResponse<null>>(`/dashboards/${id}`);
  unwrap(res);
}

export async function fetchDashboardTrash(): Promise<DashboardTrashSummary[]> {
  const res = await request.get<ApiResponse<DashboardTrashSummary[]>>('/dashboards/trash');
  return unwrap(res);
}

export async function restoreDashboard(id: string): Promise<VersionResponse> {
  const res = await request.post<ApiResponse<VersionResponse>>(`/dashboards/${id}/restore`);
  return unwrap(res);
}

export async function purgeDashboard(id: string): Promise<void> {
  const res = await request.delete<ApiResponse<null>>(`/dashboards/${id}/purge`);
  unwrap(res);
}
