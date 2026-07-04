import { describe, expect, it } from 'vitest';
import { PERMISSIONS, isPermission, parsePermissions } from './permissions';

describe('permissions', () => {
  it('isPermission accepts known values', () => {
    expect(isPermission(PERMISSIONS.DASHBOARD_VIEW)).toBe(true);
    expect(isPermission('unknown:perm')).toBe(false);
  });

  it('parsePermissions filters unknown entries', () => {
    expect(parsePermissions(['dashboard:view', 'bogus', 'dataset:manage'])).toEqual([
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.DATASET_MANAGE,
    ]);
  });
});
