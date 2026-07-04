export interface DataSourceConfig {
  host?: string;
  port?: number;
  database?: string;
  username: string;
  password?: string;
  schema?: string;
  /** 通用 JDBC：完整连接 URL */
  jdbcUrl?: string;
  driverClassName?: string;
  /** 通用 JDBC 时图表 SQL 方言 */
  sqlDialect?: 'mysql' | 'postgresql' | 'oracle' | 'sqlserver';
}

export interface DataSource {
  id: string;
  name: string;
  sourceType: 'mysql' | 'postgresql' | 'jdbc';
  status: string;
  config: DataSourceConfig;
  maxPoolSize?: number;
  queryTimeoutMs?: number;
  createdAt?: string;
  updatedAt?: string;
  /** 当前用户是否可编辑 */
  canManage?: boolean;
  /** 当前用户是否可管理该资源（manage ACL：删除/授权等） */
  canResourceManage?: boolean;
}

export interface DataSourceRequest {
  name: string;
  sourceType: string;
  config: DataSourceConfig;
  maxPoolSize?: number;
  queryTimeoutMs?: number;
}

export interface ConnectionTestResult {
  success: boolean;
  message: string;
  latencyMs: number;
}

export interface SchemaVO {
  name: string;
}

export interface TableVO {
  schema: string;
  name: string;
  type: string;
}

export interface ColumnVO {
  name: string;
  dataType: string;
  nullable: boolean;
}
