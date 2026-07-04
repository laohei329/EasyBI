/**
 * Axios 401 响应拦截：刷新会话后重试，失败则登出。
 */
import axios, { type AxiosError, type AxiosInstance } from 'axios';

export interface AuthResponseInterceptorDeps {
  refreshSession: () => Promise<boolean>;
  logout: () => void;
  getLocationPath: () => string;
  redirectToLogin: (href: string) => void;
  /** 403 时强制刷新会话权限（绕过 TTL） */
  syncSessionOnForbidden?: () => void | Promise<void>;
  /** 403 同步后提示用户权限可能已变更 */
  onForbiddenAfterSync?: () => void;
}

function isAuthEndpoint(url: string | undefined): boolean {
  return !!url && (
    url.includes('/auth/login')
    || url.includes('/auth/refresh')
    || url.includes('/auth/session')
    || url.includes('/auth/logout')
    || url.includes('/auth/change-password')
  );
}

export function createAuthResponseErrorInterceptor(
  request: AxiosInstance,
  deps: AuthResponseInterceptorDeps,
) {
  return async (error: unknown) => {
    if (!axios.isAxiosError(error)) {
      return Promise.reject(error);
    }
    const status = error.response?.status;
    const url = error.config?.url as string | undefined;
    const config = error.config as (typeof error.config & { _retry?: boolean }) | undefined;

    if (status === 401 && !isAuthEndpoint(url) && config && !config._retry) {
      config._retry = true;
      const ok = await deps.refreshSession();
      if (ok) {
        return request(config);
      }
      deps.logout();
      const path = deps.getLocationPath();
      const onPublicPage = path.startsWith('/public/');
      if (path !== '/login' && !onPublicPage) {
        deps.redirectToLogin('/login');
      }
    }
    if (status === 403 && !isAuthEndpoint(url) && deps.syncSessionOnForbidden) {
      await deps.syncSessionOnForbidden();
      deps.onForbiddenAfterSync?.();
    }
    return Promise.reject(error);
  };
}

/** 供测试断言：识别可重试的 401 业务请求。 */
export function isRetryableUnauthorized(error: AxiosError): boolean {
  const url = error.config?.url as string | undefined;
  const config = error.config as (typeof error.config & { _retry?: boolean }) | undefined;
  return error.response?.status === 401
      && !isAuthEndpoint(url)
      && !!config
      && !config._retry;
}
