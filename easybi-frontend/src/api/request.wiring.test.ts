import { describe, expect, it } from 'vitest';
import request from './request';

describe('request axios wiring', () => {
  it('configures base URL, credentials, and interceptors', () => {
    expect(request.defaults.baseURL).toBe('/api/v1');
    expect(request.defaults.withCredentials).toBe(true);

    const reqHandlers =
      (request.interceptors.request as { handlers?: Array<{ fulfilled?: unknown }> }).handlers ?? [];
    const resHandlers =
      (request.interceptors.response as { handlers?: Array<{ fulfilled?: unknown }> }).handlers ?? [];

    expect(reqHandlers.length).toBeGreaterThan(0);
    expect(resHandlers.length).toBeGreaterThan(0);
    expect(reqHandlers[0]?.fulfilled).toBeTypeOf('function');
    expect(resHandlers[0]?.fulfilled).toBeTypeOf('function');
  });
});
