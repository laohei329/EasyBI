import request, { unwrap } from './request';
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

export async function fetchDashboards(): Promise<DashboardSummary[]> {
  const res = await request.get<ApiResponse<DashboardSummary[]>>('/dashboards');
  return unwrap(res);
}

export async function fetchDashboard(id: string): Promise<DashboardDetail> {
  const res = await request.get<ApiResponse<DashboardDetail>>(`/dashboards/${id}`);
  return normalizeDashboardDetail(unwrap(res));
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
