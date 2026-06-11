import request, { unwrap } from './request';
import type { ApiResponse } from '../types/api';
import type { Dataset, DatasetRequest, FieldValuesResult, PreviewResult } from '../types/dataset';

export async function fetchDatasets(): Promise<Dataset[]> {
  const res = await request.get<ApiResponse<Dataset[]>>('/datasets');
  return unwrap(res);
}

export async function fetchDataset(id: string): Promise<Dataset> {
  const res = await request.get<ApiResponse<Dataset>>(`/datasets/${id}`);
  return unwrap(res);
}

export async function createDataset(body: DatasetRequest): Promise<Dataset> {
  const res = await request.post<ApiResponse<Dataset>>('/datasets', body);
  return unwrap(res);
}

export async function updateDataset(id: string, body: DatasetRequest): Promise<Dataset> {
  const res = await request.put<ApiResponse<Dataset>>(`/datasets/${id}`, body);
  return unwrap(res);
}

export async function deleteDataset(id: string): Promise<void> {
  unwrap(await request.delete<ApiResponse<null>>(`/datasets/${id}`));
}

export async function previewDataset(id: string): Promise<PreviewResult> {
  const res = await request.post<ApiResponse<PreviewResult>>(`/datasets/${id}/preview`);
  return unwrap(res);
}

export interface FieldValuesOptions {
  parentField?: string;
  cascadeField?: string;
  cascadeValue?: string;
  cascadeValues?: string[];
}

export async function fetchDatasetFieldValues(
  datasetId: string,
  fieldName: string,
  options?: FieldValuesOptions,
): Promise<FieldValuesResult> {
  const params: Record<string, string | string[]> = {};
  if (options?.parentField) params.parentField = options.parentField;
  if (options?.cascadeField) params.cascadeField = options.cascadeField;
  if (options?.cascadeValue) params.cascadeValue = options.cascadeValue;
  if (options?.cascadeValues?.length) params.cascadeValues = options.cascadeValues;
  const res = await request.get<ApiResponse<FieldValuesResult>>(
    `/datasets/${datasetId}/fields/${encodeURIComponent(fieldName)}/values`,
    { params: Object.keys(params).length ? params : undefined },
  );
  return unwrap(res);
}
