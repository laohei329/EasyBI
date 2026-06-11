import type { ExportTask } from '../types/export';

const TERMINAL: ReadonlySet<string> = new Set(['completed', 'failed']);

export function isExportTaskTerminal(status: string): boolean {
  return TERMINAL.has(status);
}

export interface PollExportTaskOptions {
  intervalMs?: number;
  maxAttempts?: number;
  signal?: AbortSignal;
  onProgress?: (task: ExportTask) => void;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

/** 轮询导出任务直至 completed / failed 或超时。 */
export async function pollExportTask(
  taskId: string,
  fetchTask: (id: string) => Promise<ExportTask>,
  options: PollExportTaskOptions = {},
): Promise<ExportTask> {
  const intervalMs = options.intervalMs ?? 800;
  const maxAttempts = options.maxAttempts ?? 120;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const task = await fetchTask(taskId);
    options.onProgress?.(task);
    if (isExportTaskTerminal(task.status)) {
      if (task.status === 'failed') {
        throw new Error(task.errorMessage?.trim() || '导出失败');
      }
      return task;
    }
    if (attempt < maxAttempts - 1) {
      await sleep(intervalMs, options.signal);
    }
  }
  throw new Error('导出超时，请稍后在任务列表中重试');
}
