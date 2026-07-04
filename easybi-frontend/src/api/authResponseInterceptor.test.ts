import axios, { type AxiosError } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import {
  createAuthResponseErrorInterceptor,
  isRetryableUnauthorized,
} from './authResponseInterceptor';

function axios401(url = '/datasets'): AxiosError {
  return new axios.AxiosError(
    'Unauthorized',
    '401',
    { url, method: 'get', headers: {} as never },
    {},
    {
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: { url, method: 'get', headers: {} as never },
      data: { code: 401, message: 'Unauthorized' },
    },
  );
}

describe('createAuthResponseErrorInterceptor', () => {
  it('retries request after successful refresh', async () => {
    const refreshSession = vi.fn().mockResolvedValue(true);
    const logout = vi.fn();
    const redirectToLogin = vi.fn();
    const request = vi.fn().mockResolvedValue({ data: { code: 0, data: [] } });
    const interceptor = createAuthResponseErrorInterceptor(request as never, {
      refreshSession,
      logout,
      getLocationPath: () => '/dashboards',
      redirectToLogin,
    });

    const error = axios401();
    const result = await interceptor(error);

    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ _retry: true }));
    expect(logout).not.toHaveBeenCalled();
    expect(redirectToLogin).not.toHaveBeenCalled();
    expect(result).toEqual({ data: { code: 0, data: [] } });
  });

  it('logs out and redirects when refresh fails', async () => {
    const refreshSession = vi.fn().mockResolvedValue(false);
    const logout = vi.fn();
    const redirectToLogin = vi.fn();
    const request = vi.fn();
    const interceptor = createAuthResponseErrorInterceptor(request as never, {
      refreshSession,
      logout,
      getLocationPath: () => '/dashboards',
      redirectToLogin,
    });

    await expect(interceptor(axios401())).rejects.toBeDefined();

    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(logout).toHaveBeenCalledTimes(1);
    expect(redirectToLogin).toHaveBeenCalledWith('/login');
    expect(request).not.toHaveBeenCalled();
  });

  it('does not retry auth endpoints', async () => {
    const refreshSession = vi.fn();
    const interceptor = createAuthResponseErrorInterceptor(vi.fn() as never, {
      refreshSession,
      logout: vi.fn(),
      getLocationPath: () => '/login',
      redirectToLogin: vi.fn(),
    });

    await expect(interceptor(axios401('/auth/session'))).rejects.toBeDefined();
    expect(refreshSession).not.toHaveBeenCalled();
  });

  it('does not retry twice on repeated 401', async () => {
    const refreshSession = vi.fn();
    const error = axios401();
    (error.config as { _retry?: boolean })._retry = true;
    const interceptor = createAuthResponseErrorInterceptor(vi.fn() as never, {
      refreshSession,
      logout: vi.fn(),
      getLocationPath: () => '/dashboards',
      redirectToLogin: vi.fn(),
    });

    await expect(interceptor(error)).rejects.toBe(error);
    expect(refreshSession).not.toHaveBeenCalled();
  });

  it('skips redirect on public pages', async () => {
    const redirectToLogin = vi.fn();
    const interceptor = createAuthResponseErrorInterceptor(vi.fn() as never, {
      refreshSession: vi.fn().mockResolvedValue(false),
      logout: vi.fn(),
      getLocationPath: () => '/public/dashboard/token',
      redirectToLogin,
    });

    await expect(interceptor(axios401())).rejects.toBeDefined();
    expect(redirectToLogin).not.toHaveBeenCalled();
  });

  it('calls syncSessionOnForbidden for 403', async () => {
    const syncSessionOnForbidden = vi.fn().mockResolvedValue(undefined);
    const error = new axios.AxiosError(
      'Forbidden',
      '403',
      { url: '/dashboards/d1', method: 'get', headers: {} as never },
      {},
      {
        status: 403,
        statusText: 'Forbidden',
        headers: {},
        config: { url: '/dashboards/d1', method: 'get', headers: {} as never },
        data: { code: 403, message: 'Forbidden' },
      },
    );
    const interceptor = createAuthResponseErrorInterceptor(vi.fn() as never, {
      refreshSession: vi.fn(),
      logout: vi.fn(),
      getLocationPath: () => '/dashboards',
      redirectToLogin: vi.fn(),
      syncSessionOnForbidden,
    });

    await expect(interceptor(error)).rejects.toBeDefined();
    expect(syncSessionOnForbidden).toHaveBeenCalled();
  });
});

describe('isRetryableUnauthorized', () => {
  it('identifies first 401 on business API', () => {
    expect(isRetryableUnauthorized(axios401())).toBe(true);
  });

  it('rejects auth endpoints', () => {
    expect(isRetryableUnauthorized(axios401('/auth/refresh'))).toBe(false);
  });
});
