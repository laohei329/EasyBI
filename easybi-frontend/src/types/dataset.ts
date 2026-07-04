
export interface DatasetField {
  fieldName: string;
  displayName?: string;
  dataType: string;
  fieldRole?: string;
  sortOrder?: number;
  isCalculated?: boolean;
  formula?: string;
}

export interface Dataset {
  id: string;
  name: string;
  sourceId: string;
  datasetType: 'table' | 'sql_query' | 'join_model' | 'union';
  queryConfig: Record<string, unknown>;
  cacheTtl?: number;
  schemaSnapshot?: Record<string, unknown>;
  description?: string;
  /** 允许在匿名公开仪表盘中使用 */
  publishSafe?: boolean;
  fields: DatasetField[];
  relations?: DatasetRelation[];
  /** 当前用户是否可编辑 */
  canManage?: boolean;
  /** 当前用户是否可管理该资源（manage ACL：删除/授权等） */
  canResourceManage?: boolean;
}

export interface DatasetRelation {
  leftTable: string;
  rightTable: string;
  joinType: 'inner' | 'left' | 'right';
  joinCondition: Array<{ left_field: string; right_field: string; op?: string }>;
  sortOrder?: number;
}

export interface DatasetRequest {
  name: string;
  sourceId: string;
  datasetType: string;
  queryConfig: Record<string, unknown>;
  description?: string;
  cacheTtl?: number;
  publishSafe?: boolean;
  fields?: DatasetField[];
  relations?: DatasetRelation[];
}

export interface PreviewResult {
  columns: string[];
  rows: Record<string, unknown>[];
  elapsedMs: number;
}

export interface FieldValueItem {
  value: string;
  parentValue?: string | null;
}

export interface FieldValuesResult {
  values: FieldValueItem[];
  elapsedMs: number;
}
