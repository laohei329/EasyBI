/**
 * 数据源管理 API。
 */
import request, { unwrap } from './request';
import type {
  ColumnVO,
  ConnectionTestResult,
  DataSource,
  DataSourceRequest,
  SchemaVO,
  TableVO,
} from '../types/datasource';
import type { ApiResponse } from '../types/api';

export async function fetchDataSources(): Promise<DataSource[]> {
  const res = await request.get<ApiResponse<DataSource[]>>('/datasources');
  return unwrap(res);
}

export async function fetchDataSource(id: string): Promise<DataSource> {
  const res = await request.get<ApiResponse<DataSource>>(`/datasources/${id}`);
  return unwrap(res);
}

export async function createDataSource(body: DataSourceRequest): Promise<DataSource> {
  const res = await request.post<ApiResponse<DataSource>>('/datasources', body);
  return unwrap(res);
}

export async function updateDataSource(id: string, body: DataSourceRequest): Promise<DataSource> {
  const res = await request.put<ApiResponse<DataSource>>(`/datasources/${id}`, body);
  return unwrap(res);
}

export async function deleteDataSource(id: string): Promise<void> {
  const res = await request.delete<ApiResponse<null>>(`/datasources/${id}`);
  unwrap(res);
}

export async function testDataSource(body: DataSourceRequest): Promise<ConnectionTestResult> {
  const res = await request.post<ApiResponse<ConnectionTestResult>>('/datasources/test', body);
  return unwrap(res);
}

export async function testDataSourceById(id: string): Promise<ConnectionTestResult> {
  const res = await request.post<ApiResponse<ConnectionTestResult>>(`/datasources/${id}/test`);
  return unwrap(res);
}

export async function fetchSchemas(id: string): Promise<SchemaVO[]> {
  const res = await request.get<ApiResponse<SchemaVO[]>>(`/datasources/${id}/schemas`);
  return unwrap(res);
}

export async function fetchTables(id: string, schema: string): Promise<TableVO[]> {
  const res = await request.get<ApiResponse<TableVO[]>>(`/datasources/${id}/tables`, {
    params: { schema },
  });
  return unwrap(res);
}

export async function fetchColumns(
  id: string,
  schema: string,
  table: string,
): Promise<ColumnVO[]> {
  const res = await request.get<ApiResponse<ColumnVO[]>>(
    `/datasources/${id}/tables/${encodeURIComponent(table)}/columns`,
    { params: { schema } },
  );
  return unwrap(res);
}
