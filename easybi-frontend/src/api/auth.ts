/**
 * 认证相关 API 封装（JWT 存 HttpOnly Cookie，响应体不含 Token）。
 */
import request, { axiosErrorMessage, unwrap } from './request';
import type { AuthSessionResponse } from '../types/api';

export async function fetchSession(): Promise<AuthSessionResponse | null> {
  try {
    const res = await request.get<{ code: number; message: string; data: AuthSessionResponse }>(
      '/auth/session',
    );
    return unwrap(res);
  } catch {
    return null;
  }
}

export async function login(username: string, password: string): Promise<AuthSessionResponse> {
  try {
    const res = await request.post<{ code: number; message: string; data: AuthSessionResponse }>(
      '/auth/login',
      { username, password },
    );
    return unwrap(res);
  } catch (error) {
    throw new Error(axiosErrorMessage(error));
  }
}

export async function refresh(): Promise<AuthSessionResponse> {
  const res = await request.post<{ code: number; message: string; data: AuthSessionResponse }>(
    '/auth/refresh',
  );
  return unwrap(res);
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<AuthSessionResponse> {
  try {
    const res = await request.post<{ code: number; message: string; data: AuthSessionResponse }>(
      '/auth/change-password',
      { currentPassword, newPassword },
    );
    return unwrap(res);
  } catch (error) {
    throw new Error(axiosErrorMessage(error));
  }
}

export async function logoutApi(): Promise<void> {
  try {
    await request.post('/auth/logout');
  } catch {
    // 忽略网络错误，本地仍清状态
  }
}
