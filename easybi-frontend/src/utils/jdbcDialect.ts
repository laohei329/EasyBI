import type { DataSourceConfig } from '../types/datasource';

/** 从 JDBC URL 推断查询 SQL 方言（与后端 MetadataDatabaseVendor 对齐） */
export function inferSqlDialectFromJdbcUrl(
  jdbcUrl: string | undefined,
): DataSourceConfig['sqlDialect'] | undefined {
  if (!jdbcUrl?.trim()) return undefined;
  const u = jdbcUrl.trim().toLowerCase();
  if (u.startsWith('jdbc:postgresql:') || u.startsWith('jdbc:postgres:')) return 'postgresql';
  if (u.startsWith('jdbc:oracle:')) return 'oracle';
  if (u.startsWith('jdbc:sqlserver:') || u.startsWith('jdbc:microsoft:sqlserver:')) return 'sqlserver';
  if (u.startsWith('jdbc:mysql:') || u.startsWith('jdbc:mariadb:')) return 'mysql';
  return undefined;
}

export const SQL_DIALECT_OPTIONS = [
  { value: 'mysql', label: 'MySQL（反引号 + LIMIT）' },
  { value: 'postgresql', label: 'PostgreSQL（双引号 + FETCH）' },
  { value: 'oracle', label: 'Oracle（双引号 + FETCH）' },
  { value: 'sqlserver', label: 'SQL Server（方括号 + TOP）' },
] as const;
