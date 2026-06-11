import type { Layout } from 'react-grid-layout/legacy';
import type { DashboardLayout, DashboardWidget } from '../../../types/dashboard';

export function widgetsToLayouts(
  widgets: DashboardWidget[],
  hiddenIds: Set<string> = new Set(),
): Layout {
  return widgets.map((w) => ({
    i: w.id,
    x: w.x,
    y: w.y,
    w: w.w,
    h: w.h,
    minW: w.minW ?? 2,
    minH: w.minH ?? 2,
    static: hiddenIds.has(w.id),
  }));
}

/** 以完整 widgets 为基准更新坐标；layouts 中未出现的组件（如 Tab 内隐藏项）原样保留。 */
export function applyLayoutsToWidgets(
  layouts: Layout,
  widgets: DashboardWidget[],
): DashboardWidget[] {
  const layoutMap = new Map(layouts.map((l) => [l.i, l]));
  return widgets.map((w) => {
    const l = layoutMap.get(w.id);
    if (!l) return w;
    return {
      ...w,
      x: l.x,
      y: l.y,
      w: l.w,
      h: l.h,
      minW: l.minW ?? w.minW,
      minH: l.minH ?? w.minH,
    };
  });
}

export function gridCols(layout: DashboardLayout): number {
  return layout.grid?.cols ?? 12;
}

export function gridRowHeight(layout: DashboardLayout): number {
  return layout.grid?.rowHeight ?? 30;
}
