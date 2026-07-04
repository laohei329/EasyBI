import type { Layout } from 'react-grid-layout/legacy';
import type { DashboardWidget, WidgetFreeRect } from '../types/dashboard';

/** 多选时是否随主组件一起平移（栅格缩放时通常为 false）。 */
export function shouldMultiMoveSelection(
  selectedIds: Set<string>,
  primaryId: string,
  options?: { resized?: boolean; blockMultiOnResize?: boolean },
): boolean {
  if (selectedIds.size <= 1 || !selectedIds.has(primaryId)) return false;
  if (options?.blockMultiOnResize && options.resized) return false;
  return true;
}

export type SelectionLayoutDeltaInput =
  | {
      mode: 'grid';
      widgets: DashboardWidget[];
      layoutDelta: Layout;
      previousWidgets: DashboardWidget[];
      selectedIds: Set<string>;
    }
  | {
      mode: 'free';
      widgets: DashboardWidget[];
      primaryId: string;
      primaryRect: WidgetFreeRect;
      startPositions: Map<string, { left: number; top: number }>;
      selectedIds: Set<string>;
    };

/**
 * 栅格/自由画布统一：主组件几何变更 + 多选联动平移。
 * - grid：来自 RGL layoutDelta，缩放时不联动
 * - free：基于拖拽起点的绝对坐标，避免 delta 累积漂移
 */
export function applySelectionLayoutDelta(input: SelectionLayoutDeltaInput): DashboardWidget[] {
  if (input.mode === 'grid') {
    return applyGridSelectionDelta(input);
  }
  return applyFreeSelectionDelta(input);
}

function applyGridSelectionDelta({
  widgets,
  layoutDelta,
  previousWidgets,
  selectedIds,
}: Extract<SelectionLayoutDeltaInput, { mode: 'grid' }>): DashboardWidget[] {
  const prevMap = new Map(previousWidgets.map((w) => [w.id, w]));
  const deltaMap = new Map(layoutDelta.map((l) => [l.i, l]));

  let primaryId: string | null = null;
  let dx = 0;
  let dy = 0;
  let resized = false;

  for (const [id, next] of deltaMap) {
    const prev = prevMap.get(id);
    if (!prev) continue;
    if (next.x !== prev.x || next.y !== prev.y || next.w !== prev.w || next.h !== prev.h) {
      primaryId = id;
      dx = next.x - prev.x;
      dy = next.y - prev.y;
      resized = next.w !== prev.w || next.h !== prev.h;
      break;
    }
  }

  if (!primaryId) return widgets;

  const multi = shouldMultiMoveSelection(selectedIds, primaryId, {
    resized,
    blockMultiOnResize: true,
  });

  return widgets.map((w) => {
    const l = deltaMap.get(w.id);
    if (w.id === primaryId && l) {
      return { ...w, x: l.x, y: l.y, w: l.w, h: l.h, minW: l.minW ?? w.minW, minH: l.minH ?? w.minH };
    }
    if (multi && selectedIds.has(w.id)) {
      return { ...w, x: Math.max(0, w.x + dx), y: Math.max(0, w.y + dy) };
    }
    if (l) {
      return { ...w, x: l.x, y: l.y, w: l.w, h: l.h, minW: l.minW ?? w.minW, minH: l.minH ?? w.minH };
    }
    return w;
  });
}

function applyFreeSelectionDelta({
  widgets,
  primaryId,
  primaryRect,
  startPositions,
  selectedIds,
}: Extract<SelectionLayoutDeltaInput, { mode: 'free' }>): DashboardWidget[] {
  const primaryStart = startPositions.get(primaryId);
  if (!primaryStart) return widgets;
  const dx = primaryRect.left - primaryStart.left;
  const dy = primaryRect.top - primaryStart.top;
  const multi = shouldMultiMoveSelection(selectedIds, primaryId);

  return widgets.map((w) => {
    if (!w.free) return w;
    if (w.id === primaryId) {
      return { ...w, free: primaryRect };
    }
    if (multi && selectedIds.has(w.id)) {
      const start = startPositions.get(w.id);
      if (!start) return w;
      return {
        ...w,
        free: {
          ...w.free,
          left: Math.max(0, start.left + dx),
          top: Math.max(0, start.top + dy),
        },
      };
    }
    return w;
  });
}
