import { describe, expect, it } from 'vitest';
import { hasPermission, type AuthUser } from './useAuthStore';

const user = (permissions: string[]): AuthUser => ({
  username: 'u',
  displayName: 'U',
  roles: ['admin'],
  tenantId: 'default',
  permissions,
});

describe('hasPermission', () => {
  it('matches exact permission', () => {
    expect(hasPermission(user(['dashboard:view']), 'dashboard:view')).toBe(true);
  });

  it('allows view when user has manage', () => {
    expect(hasPermission(user(['dashboard:manage']), 'dashboard:view')).toBe(true);
  });

  it('denies unrelated permission', () => {
    expect(hasPermission(user(['dashboard:view']), 'audit:view')).toBe(false);
  });
});
