import { describe, expect, it, vi } from 'vitest';
import { ensureCsrfToken, isCsrfExemptUrl, isMutatingMethod } from './requestCsrf';

describe('requestCsrf', () => {
  it('detects mutating methods', () => {
    expect(isMutatingMethod('POST')).toBe(true);
    expect(isMutatingMethod('get')).toBe(false);
  });

  it('exempts auth and public URLs', () => {
    expect(isCsrfExemptUrl('/api/v1/auth/login')).toBe(true);
    expect(isCsrfExemptUrl('/api/v1/dashboards')).toBe(false);
  });

  it('bootstraps session when token missing', async () => {
    const fetchSession = vi.fn().mockResolvedValue({});
    let token: string | null = null;
    const readToken = () => token;

    const p1 = ensureCsrfToken(readToken, fetchSession);
    token = 'csrf-1';
    await expect(p1).resolves.toBe(true);
    expect(fetchSession).toHaveBeenCalledTimes(1);
  });

  it('dedupes concurrent bootstrap calls', async () => {
    const fetchSession = vi.fn().mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({}), 10)),
    );
    let token: string | null = null;
    const readToken = () => token;

    const p1 = ensureCsrfToken(readToken, fetchSession);
    const p2 = ensureCsrfToken(readToken, fetchSession);
    token = 'csrf-2';
    await Promise.all([p1, p2]);
    expect(fetchSession).toHaveBeenCalledTimes(1);
  });
});
