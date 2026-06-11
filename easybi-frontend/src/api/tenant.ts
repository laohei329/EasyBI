/**
 * 租户管理 API（平台管理员 platform:manage）。
 */
import request, { axiosErrorMessage, unwrap } from './request';
import type { ApiResponse } from '../types/api';
import type {
  TenantCreateRequest,
  TenantCreateResponse,
  TenantResponse,
  TenantUpdateRequest,
} from '../types/tenant';

export async function fetchCurrentTenant(): Promise<TenantResponse> {
  const res = await request.get<ApiResponse<TenantResponse>>('/tenants/current');
  return unwrap(res);
}

export async function fetchTenants(): Promise<TenantResponse[]> {
  const res = await request.get<ApiResponse<TenantResponse[]>>('/tenants');
  return unwrap(res);
}

export async function createTenant(body: TenantCreateRequest): Promise<TenantCreateResponse> {
  try {
    const res = await request.post<ApiResponse<TenantCreateResponse>>('/tenants', body);
    return unwrap(res);
  } catch (error) {
    throw new Error(axiosErrorMessage(error));
  }
}

export async function updateTenant(id: string, body: TenantUpdateRequest): Promise<TenantResponse> {
  try {
    const res = await request.patch<ApiResponse<TenantResponse>>(`/tenants/${id}`, body);
    return unwrap(res);
  } catch (error) {
    throw new Error(axiosErrorMessage(error));
  }
}
