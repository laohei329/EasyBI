/**
 * 审计 API（需 audit:view）。
 */
import request, { unwrap } from './request';
import type { ApiResponse } from '../types/api';
import type {
  OperationAuditEntry,
  OperationAuditQuery,
  PageResult,
  QueryAuditEntry,
  QueryAuditQuery,
} from '../types/audit';

export async function fetchOperationAudits(
  query: OperationAuditQuery = {},
): Promise<PageResult<OperationAuditEntry>> {
  const res = await request.get<ApiResponse<PageResult<OperationAuditEntry>>>('/audit/operations', {
    params: query,
  });
  return unwrap(res);
}

export async function fetchQueryAudits(
  query: QueryAuditQuery = {},
): Promise<PageResult<QueryAuditEntry>> {
  const res = await request.get<ApiResponse<PageResult<QueryAuditEntry>>>('/audit/queries', {
    params: query,
  });
  return unwrap(res);
}
