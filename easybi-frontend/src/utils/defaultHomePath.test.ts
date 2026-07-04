import { describe, expect, it } from 'vitest';
import { defaultHomePath } from './defaultHomePath';
import { listAppNavigationPaths } from './navigationPaths';
import type { AuthUser } from '../stores/useAuthStore';

const baseUser: AuthUser = {
  username: 'u',
  displayName: 'U',
  roles: [],
  permissions: [],
};

describe('defaultHomePath', () => {
  it('prefers datasource when available', () => {
    expect(defaultHomePath({ ...baseUser, permissions: ['datasource:view'] })).toBe('/datasources');
  });

  it('falls back to dashboards for dashboard view only', () => {
    expect(defaultHomePath({ ...baseUser, permissions: ['dashboard:view'] })).toBe('/dashboards');
  });

  it('includes export tasks in navigation paths for dashboard view', () => {
    expect(listAppNavigationPaths({ ...baseUser, permissions: ['dashboard:view'] })).toEqual([
      '/dashboards',
      '/export/tasks',
    ]);
  });

  it('returns null when user has no view permissions', () => {
    expect(defaultHomePath(baseUser)).toBeNull();
    expect(defaultHomePath(null)).toBeNull();
  });
});
