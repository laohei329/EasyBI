import { describe, expect, it } from 'vitest';
import { PERMISSIONS, type Permission } from '../constants/permissions';
import { hasPermission, type AuthUser } from './useAuthStore';

const user = (permissions: Permission[]): AuthUser => ({
  username: 'u',
  displayName: 'U',
  roles: ['admin'],
  permissions,
});

describe('hasPermission', () => {
  it('matches exact permission', () => {
    expect(hasPermission(user([PERMISSIONS.DASHBOARD_VIEW]), PERMISSIONS.DASHBOARD_VIEW)).toBe(true);
  });

  it('allows view when user has manage', () => {
    expect(hasPermission(user([PERMISSIONS.DASHBOARD_MANAGE]), PERMISSIONS.DASHBOARD_VIEW)).toBe(true);
  });

  it('denies unrelated permission', () => {
    expect(hasPermission(user([PERMISSIONS.DASHBOARD_VIEW]), PERMISSIONS.AUDIT_VIEW)).toBe(false);
  });
});
