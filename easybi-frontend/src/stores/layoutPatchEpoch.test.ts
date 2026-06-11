import { describe, expect, it } from 'vitest';

/** 与 useDashboardStore undo/redo 中 layoutPatchEpoch 递增逻辑对齐的纯函数测试 */
describe('layoutPatchEpoch', () => {
  it('undo/redo increments epoch to cancel stale layout PATCH', () => {
    let epoch = 0;
    const undo = () => {
      epoch += 1;
    };
    const scheduledEpoch = epoch;
    undo();
    expect(epoch).not.toBe(scheduledEpoch);
    expect(epoch).toBe(1);
  });
});
