import { describe, expect, it } from 'vitest';
import { safeRedirectPath } from './safeRedirect';

describe('safeRedirectPath', () => {
  it('allows in-app paths', () => {
    expect(safeRedirectPath('/dashboards')).toBe('/dashboards');
    expect(safeRedirectPath('/admin/audit')).toBe('/admin/audit');
  });

  it('rejects protocol-relative and external paths', () => {
    expect(safeRedirectPath('//evil.com')).toBe('/dashboards');
    expect(safeRedirectPath('https://evil.com')).toBe('/dashboards');
    expect(safeRedirectPath('/\\evil.com')).toBe('/dashboards');
  });

  it('falls back when empty', () => {
    expect(safeRedirectPath(undefined)).toBe('/dashboards');
    expect(safeRedirectPath('')).toBe('/dashboards');
  });
});
