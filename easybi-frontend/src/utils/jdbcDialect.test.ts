import { describe, expect, it } from 'vitest';
import { SQL_DIALECT_OPTIONS, inferSqlDialectFromJdbcUrl } from './jdbcDialect';

describe('inferSqlDialectFromJdbcUrl', () => {
  it('returns undefined for blank input', () => {
    expect(inferSqlDialectFromJdbcUrl(undefined)).toBeUndefined();
    expect(inferSqlDialectFromJdbcUrl('   ')).toBeUndefined();
  });

  it('detects all supported vendors', () => {
    expect(inferSqlDialectFromJdbcUrl('jdbc:mysql://localhost:3306/easybi')).toBe('mysql');
    expect(inferSqlDialectFromJdbcUrl('jdbc:mariadb://localhost/easybi')).toBe('mysql');
    expect(inferSqlDialectFromJdbcUrl('jdbc:postgresql://localhost:5432/easybi')).toBe('postgresql');
    expect(inferSqlDialectFromJdbcUrl('jdbc:postgres://localhost/easybi')).toBe('postgresql');
    expect(inferSqlDialectFromJdbcUrl('jdbc:oracle:thin:@//localhost:1521/FREEPDB1')).toBe('oracle');
    expect(inferSqlDialectFromJdbcUrl('jdbc:sqlserver://localhost:1433;databaseName=easybi')).toBe('sqlserver');
    expect(inferSqlDialectFromJdbcUrl('jdbc:microsoft:sqlserver://localhost/easybi')).toBe('sqlserver');
  });

  it('returns undefined for unknown jdbc url', () => {
    expect(inferSqlDialectFromJdbcUrl('jdbc:h2:mem:test')).toBeUndefined();
  });
});

describe('SQL_DIALECT_OPTIONS', () => {
  it('lists four dialects', () => {
    expect(SQL_DIALECT_OPTIONS.map((o) => o.value)).toEqual([
      'mysql',
      'postgresql',
      'oracle',
      'sqlserver',
    ]);
  });
});
