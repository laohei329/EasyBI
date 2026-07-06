import { describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import {
  clearSessionQueryCache,
  invalidatePermissionAdminQueries,
  invalidatePublicDashboardQueries,
  queryKeys,
} from './queryKeys';

describe('queryKeys', () => {
  it('publicFieldValues uses stable prefix', () => {
    expect(queryKeys.publicFieldValues('tok-1')).toEqual(['public-field-values', 'tok-1']);
  });

  it('invalidatePublicDashboardQueries includes public field values', () => {
    const client = new QueryClient();
    const spy = vi.spyOn(client, 'invalidateQueries');

    invalidatePublicDashboardQueries(client, 'tok-1');

    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.publicFieldValues('tok-1') });
  });

  it('invalidatePermissionAdminQueries refreshes datasets and query caches', () => {
    const client = new QueryClient();
    const spy = vi.spyOn(client, 'invalidateQueries');

    invalidatePermissionAdminQueries(client);

    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.datasets() });
    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.datasources() });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['dashboard-query'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['designer-batch'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.users() });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['acl-subjects'] });
  });

  it('clearSessionQueryCache removes session-scoped query data', () => {
    const client = new QueryClient();
    const spy = vi.spyOn(client, 'removeQueries');

    clearSessionQueryCache(client);

    expect(spy).toHaveBeenCalledWith({ queryKey: ['public-query'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['dashboard-field-values'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['public-dashboard'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['dashboards'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['datasets'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['resource-permissions'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['acl-subjects'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.exportTasks() });
    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.users() });
    expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.roles() });
  });
});
