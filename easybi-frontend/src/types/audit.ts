export interface OperationAuditEntry {
  id: string;
  userId: string | null;
  username: string | null;
  action: string;
  resourceType: string | null;
  resourceId: string | null;
  detail: string | null;
  ip: string | null;
  success: boolean;
  errorMessage: string | null;
  createdAt: string;
}

export interface QueryAuditEntry {
  id: string;
  userId: string | null;
  username: string | null;
  chartId: string | null;
  datasetId: string | null;
  sqlPreview: string | null;
  queryTimeMs: number | null;
  rowCount: number | null;
  rowLimit: number | null;
  truncated: boolean | null;
  cacheHit: boolean | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface AuditTimeRangeQuery {
  from?: string;
  to?: string;
}

export interface OperationAuditQuery extends AuditTimeRangeQuery {
  page?: number;
  size?: number;
  action?: string;
  userId?: string;
  resourceType?: string;
  success?: boolean;
}

export interface QueryAuditQuery extends AuditTimeRangeQuery {
  page?: number;
  size?: number;
  userId?: string;
  chartId?: string;
  datasetId?: string;
  failedOnly?: boolean;
}
