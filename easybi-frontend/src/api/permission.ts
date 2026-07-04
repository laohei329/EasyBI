import request, { unwrap } from './request';
import type { ApiResponse } from '../types/api';
import type {
  AclSubjectsResponse,
  ResourceAclType,
  ResourcePermission,
  ResourcePermissionRequest,
} from '../types/permission';

export async function fetchAclSubjects(
  resourceType: ResourceAclType,
  resourceId: string,
): Promise<AclSubjectsResponse> {
  const res = await request.get<ApiResponse<AclSubjectsResponse>>('/permissions/subjects', {
    params: { resourceType, resourceId },
  });
  return unwrap(res);
}

export async function listResourcePermissions(
  resourceType: ResourceAclType,
  resourceId: string,
): Promise<ResourcePermission[]> {
  const res = await request.get<ApiResponse<ResourcePermission[]>>('/permissions', {
    params: { resourceType, resourceId },
  });
  return unwrap(res);
}

export async function grantResourcePermission(
  body: ResourcePermissionRequest,
): Promise<ResourcePermission> {
  const res = await request.post<ApiResponse<ResourcePermission>>('/permissions', body);
  return unwrap(res);
}

export async function revokeResourcePermission(id: string): Promise<void> {
  const res = await request.delete<ApiResponse<null>>(`/permissions/${id}`);
  unwrap(res);
}
