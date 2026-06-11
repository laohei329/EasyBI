/** 设计器保存/查询前将当前图表 Form 草稿同步刷入 store */
let flushActiveChartForm: (() => void) | null = null;

export function registerDesignerChartFormFlush(fn: () => void): () => void {
  flushActiveChartForm = fn;
  return () => {
    if (flushActiveChartForm === fn) {
      flushActiveChartForm = null;
    }
  };
}

/** 同步刷入 store（查询/保存前必须 await 此调用完成） */
export function flushDesignerChartFormToStore(): void {
  flushActiveChartForm?.();
}
