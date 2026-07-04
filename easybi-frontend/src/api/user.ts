/**
 * 用户管理 API（需 user:manage）。
 */
import request, { axiosErrorMessage, unwrap } from './request';
import type { ApiResponse } from '../types/api';
import type { UserCreateRequest, UserResponse, UserUpdateRequest } from '../types/user';

export async function fetchUserRoleOptions(): Promise<Array<{ id: string; name: string }>> {
  const res = await request.get<ApiResponse<Array<{ id: string; name: string }>>>('/users/role-options');
  return unwrap(res);
}

export async function fetchUsers(): Promise<UserResponse[]> {
  const res = await request.get<ApiResponse<UserResponse[]>>('/users');
  return unwrap(res);
}

export async function createUser(body: UserCreateRequest): Promise<UserResponse> {
  try {
    const res = await request.post<ApiResponse<UserResponse>>('/users', body);
    return unwrap(res);
  } catch (error) {
    throw new Error(axiosErrorMessage(error));
  }
}

export async function updateUser(id: string, body: UserUpdateRequest): Promise<UserResponse> {
  try {
    const res = await request.patch<ApiResponse<UserResponse>>(`/users/${id}`, body);
    return unwrap(res);
  } catch (error) {
    throw new Error(axiosErrorMessage(error));
  }
}

export async function disableUser(id: string): Promise<void> {
  try {
    await request.delete(`/users/${id}`);
  } catch (error) {
    throw new Error(axiosErrorMessage(error));
  }
}
