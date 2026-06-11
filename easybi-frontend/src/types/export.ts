export type ExportTaskStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface ExportTask {
  id: string;
  taskType: string;
  resourceType: string;
  resourceId: string;
  status: ExportTaskStatus;
  progress: number;
  errorMessage?: string | null;
  expiresAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}
