import request, { unwrap } from './request';
import type { ApiResponse } from '../types/api';
import type { ExportTask } from '../types/export';
import type { DashboardQueryBody } from '../utils/dashboardQueryFilters';
import { buildChartExportBody } from '../utils/chartExport';
import { pollExportTask } from '../utils/pollExportTask';

export type ChartExportBody = Pick<
  DashboardQueryBody,
  'runtimeFilters' | 'chartFilters' | 'chartConfigOverrides'
>;

function buildBody(
  chartId: string,
  queryBody?: DashboardQueryBody,
): ChartExportBody {
  return queryBody ? buildChartExportBody(chartId, queryBody) : {};
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

/** 同步导出（小数据量，阻塞至响应返回） */
export async function exportChartExcel(
  chartId: string,
  filename: string,
  queryBody?: DashboardQueryBody,
): Promise<void> {
  const body = buildBody(chartId, queryBody);
  const res = await request.post(`/export/chart/${chartId}/excel`, body, {
    responseType: 'blob',
  });
  const blob = new Blob([res.data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, filename);
}

export async function submitChartExportAsync(
  chartId: string,
  queryBody?: DashboardQueryBody,
): Promise<ExportTask> {
  const body = buildBody(chartId, queryBody);
  const res = await request.post<ApiResponse<ExportTask>>(
    `/export/chart/${chartId}/excel/async`,
    body,
  );
  return unwrap(res);
}

export async function listExportTasks(): Promise<ExportTask[]> {
  const res = await request.get<ApiResponse<ExportTask[]>>('/export/tasks');
  return unwrap(res);
}

export async function fetchExportTask(taskId: string): Promise<ExportTask> {
  const res = await request.get<ApiResponse<ExportTask>>(`/export/tasks/${taskId}`);
  return unwrap(res);
}

export async function downloadExportTaskFile(taskId: string): Promise<Blob> {
  const res = await request.get(`/export/tasks/${taskId}/download`, {
    responseType: 'blob',
  });
  return new Blob([res.data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export interface ExportChartExcelAsyncOptions {
  onProgress?: (task: ExportTask) => void;
  signal?: AbortSignal;
}

/** 提交异步任务 → 轮询状态 → 下载 Excel */
export async function exportChartExcelAsync(
  chartId: string,
  filename: string,
  queryBody?: DashboardQueryBody,
  options?: ExportChartExcelAsyncOptions,
): Promise<void> {
  const submitted = await submitChartExportAsync(chartId, queryBody);
  options?.onProgress?.(submitted);
  await pollExportTask(submitted.id, fetchExportTask, {
    onProgress: options?.onProgress,
    signal: options?.signal,
  });
  const blob = await downloadExportTaskFile(submitted.id);
  triggerBlobDownload(blob, filename);
}
