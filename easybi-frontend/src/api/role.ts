/**
 * 角色管理 API（需 role:manage）。
 */
import request, { axiosErrorMessage, unwrap } from './request';
import { parsePermissions, type Permission } from '../constants/permissions';
import type { ApiResponse } from '../types/api';
import type { RoleCreateRequest, RoleResponse, RoleUpdateRequest } from '../types/role';

export async function fetchRoles(): Promise<RoleResponse[]> {
  const res = await request.get<ApiResponse<RoleResponse[]>>('/roles');
  return unwrap(res).map((role) => ({
    ...role,
    permissions: parsePermissions(role.permissions),
  }));
}

export async function fetchRolePermissionOptions(): Promise<Permission[]> {
  const res = await request.get<ApiResponse<string[]>>('/roles/permission-options');
  return parsePermissions(unwrap(res));
}

export async function createRole(body: RoleCreateRequest): Promise<RoleResponse> {
  try {
    const res = await request.post<ApiResponse<RoleResponse>>('/roles', body);
    return unwrap(res);
  } catch (error) {
    throw new Error(axiosErrorMessage(error));
  }
}

export async function updateRole(id: string, body: RoleUpdateRequest): Promise<RoleResponse> {
  try {
    const res = await request.patch<ApiResponse<RoleResponse>>(`/roles/${id}`, body);
    return unwrap(res);
  } catch (error) {
    throw new Error(axiosErrorMessage(error));
  }
}

export async function deleteRole(id: string): Promise<void> {
  try {
    await request.delete(`/roles/${id}`);
  } catch (error) {
    throw new Error(axiosErrorMessage(error));
  }
}
