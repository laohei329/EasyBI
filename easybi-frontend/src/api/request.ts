/**
 * Axios 实例：统一 baseURL、HttpOnly Cookie 会话、401 刷新、错误信息解析。
 */
import axios from 'axios';
import { message } from 'antd';
import { fetchSession } from './auth';
import { createAuthResponseErrorInterceptor } from './authResponseInterceptor';
import { ensureCsrfToken, isCsrfExemptUrl, isMutatingMethod } from './requestCsrf';
import type { Permission } from '../constants/permissions';
import type { ApiResponse } from '../types/api';
import { translateApiMessage } from '../utils/messages';

const USER_KEY = 'easybi_user';

export function readCsrfToken(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

type StoredUser = {
  username: string;
  displayName: string;
  roles: string[];
  permissions?: Permission[];
};

export const userStorage = {
  /** 仅 UI 展示缓存，不参与鉴权（hydrate 始终走 /auth/session）。 */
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

request.interceptors.request.use(async (config) => {
  const method = config.method?.toUpperCase();
  const url = config.url ?? '';
  if (isMutatingMethod(method) && !isCsrfExemptUrl(url)) {
    await ensureCsrfToken(readCsrfToken, () => fetchSession());
    const csrf = readCsrfToken();
    if (!csrf) {
      return Promise.reject(new Error('CSRF token unavailable; refresh the page'));
    }
    config.headers.set('X-XSRF-TOKEN', csrf);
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
  createAuthResponseErrorInterceptor(request, {
    refreshSession,
    logout: () => {
      void import('../stores/useAuthStore').then(({ useAuthStore }) => {
        useAuthStore.getState().logout();
      });
    },
    getLocationPath: () => window.location.pathname,
    redirectToLogin: (href) => {
      window.location.href = href;
    },
    syncSessionOnForbidden: async () => {
      const { useAuthStore } = await import('../stores/useAuthStore');
      await useAuthStore.getState().forceSyncSession();
    },
    onForbiddenAfterSync: () => {
      message.warning('权限已变更，部分操作可能不可用，请刷新页面或重新进入');
      void import('./queryClientHolder').then(({ getBoundQueryClient }) => {
        void import('./queryKeys').then(({ invalidateQueriesForSessionPermissionChange }) => {
          const client = getBoundQueryClient();
          if (client) invalidateQueriesForSessionPermissionChange(client);
        });
      });
    },
  }),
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
    if (error.response.status === 403) {
      return '无权限执行此操作（如权限已变更，请刷新页面）';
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
