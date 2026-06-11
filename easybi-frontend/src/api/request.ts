/**
 * Axios 实例：统一 baseURL、HttpOnly Cookie 会话、401 刷新、错误信息解析。
 */
import axios from 'axios';
import { translateApiMessage } from '../utils/messages';
import type { ApiResponse } from '../types/api';

const USER_KEY = 'easybi_user';
const TENANT_KEY = 'easybi_tenant_id';

function readCsrfToken(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export const tenantStorage = {
  get: () => localStorage.getItem(TENANT_KEY) ?? 'default',
  set: (tenantId: string) => localStorage.setItem(TENANT_KEY, tenantId),
  clear: () => localStorage.removeItem(TENANT_KEY),
};

type StoredUser = {
  username: string;
  displayName: string;
  tenantId?: string;
  roles: string[];
  permissions?: string[];
};

export const userStorage = {
  get: (): StoredUser | null => {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as StoredUser;
    } catch {
      return null;
    }
  },
  set: (user: StoredUser) => localStorage.setItem(USER_KEY, JSON.stringify(user)),
  clear: () => localStorage.removeItem(USER_KEY),
};

const request = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
  withCredentials: true,
});

let refreshPromise: Promise<boolean> | null = null;

request.interceptors.request.use((config) => {
  const method = config.method?.toUpperCase();
  if (method && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrf = readCsrfToken();
    if (csrf) {
      config.headers.set('X-XSRF-TOKEN', csrf);
    }
  }
  return config;
});

async function refreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const { useAuthStore } = await import('../stores/useAuthStore');
      return useAuthStore.getState().tryRefresh();
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

request.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const url = error.config?.url as string | undefined;
    const isAuthEndpoint =
      url?.includes('/auth/login')
      || url?.includes('/auth/refresh')
      || url?.includes('/auth/session')
      || url?.includes('/auth/logout')
      || url?.includes('/auth/change-password');

    if (status === 401 && !isAuthEndpoint && error.config && !error.config._retry) {
      error.config._retry = true;
      const ok = await refreshSession();
      if (ok) {
        return request(error.config);
      }
      const { useAuthStore } = await import('../stores/useAuthStore');
      useAuthStore.getState().logout();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

export default request;

export function unwrap<T>(response: { data: ApiResponse<T> }): T {
  const body = response.data;
  if (body.code !== 0) {
    throw new Error(body.message || 'Request failed');
  }
  return body.data;
}

/** 从 Axios 错误中读取后端 R.code；无 body 时回退 HTTP status。 */
export function axiosBizErrorCode(error: unknown): number | undefined {
  if (!axios.isAxiosError(error)) return undefined;
  const data = error.response?.data as { code?: number } | undefined;
  if (typeof data?.code === 'number') return data.code;
  const status = error.response?.status;
  return typeof status === 'number' ? status : undefined;
}

/** 是否为版本冲突等业务 409（读 R.code，不依赖 message 文案）。 */
export function isAxiosConflictError(error: unknown): boolean {
  return axiosBizErrorCode(error) === 409;
}

/** 从 Axios 错误中提取后端 R.message 或友好文案。 */
export function axiosErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (data?.message) return translateApiMessage(data.message);
    if (!error.response) {
      return `无法连接后端，请先启动 easybi-server（端口 ${import.meta.env.VITE_SERVER_PORT ?? '8080'}）`;
    }
    if (error.response.status === 500) {
      const msg = data?.message ?? '';
      if (!msg || msg === 'Internal server error') {
        return '后端接口异常，请重启 easybi-server 后再试（筛选选项需最新后端）';
      }
    }
    if (error.response?.status) {
      return `请求失败 (${error.response.status})`;
    }
    if (error.message === 'Network Error') {
      return '无法连接后端，请确认 easybi-server 已启动';
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return 'Request failed';
}
