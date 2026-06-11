import { describe, expect, it } from 'vitest';
import { defaultHomePath } from './defaultHomePath';
import type { AuthUser } from '../stores/useAuthStore';

const baseUser: AuthUser = {
  username: 'u',
  displayName: 'U',
  roles: [],
  tenantId: 'default',
  permissions: [],
};

describe('defaultHomePath', () => {
  it('prefers datasource when available', () => {
    expect(defaultHomePath({ ...baseUser, permissions: ['datasource:view'] })).toBe('/datasources');
  });

  it('falls back to dashboards for dashboard view only', () => {
    expect(defaultHomePath({ ...baseUser, permissions: ['dashboard:view'] })).toBe('/dashboards');
  });
});
