import { describe, expect, it, vi } from 'vitest';
import { isExportTaskTerminal, pollExportTask } from './pollExportTask';
import type { ExportTask } from '../types/export';

function task(status: ExportTask['status'], progress = 0): ExportTask {
  return {
    id: 't1',
    taskType: 'excel',
    resourceType: 'chart',
    resourceId: 'c1',
    status,
    progress,
  };
}

describe('isExportTaskTerminal', () => {
  it('recognizes completed and failed', () => {
    expect(isExportTaskTerminal('completed')).toBe(true);
    expect(isExportTaskTerminal('failed')).toBe(true);
    expect(isExportTaskTerminal('pending')).toBe(false);
  });
});

describe('pollExportTask', () => {
  it('returns when task completes', async () => {
    const fetchTask = vi
      .fn()
      .mockResolvedValueOnce(task('pending', 0))
      .mockResolvedValueOnce(task('running', 50))
      .mockResolvedValueOnce(task('completed', 100));

    const result = await pollExportTask('t1', fetchTask, { intervalMs: 1, maxAttempts: 10 });
    expect(result.status).toBe('completed');
    expect(fetchTask).toHaveBeenCalledTimes(3);
  });

  it('throws on failed status', async () => {
    const failed = task('failed', 0);
    failed.errorMessage = 'disk full';
    const fetchTask = vi.fn().mockResolvedValue(failed);

    await expect(
      pollExportTask('t1', fetchTask, { intervalMs: 1, maxAttempts: 3 }),
    ).rejects.toThrow('disk full');
  });
});
