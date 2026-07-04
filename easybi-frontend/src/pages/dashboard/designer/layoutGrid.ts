import type { Layout } from 'react-grid-layout/legacy';
import type { ChartItem, DashboardLayout, DashboardWidget } from '../../../types/dashboard';
import { GRID_RESIZE_MIN } from '../../../utils/dashboardLayoutUtils';
import { withKpiWidgetBounds } from '../../../utils/kpiWidgetLayout';

export function widgetsToLayouts(
  widgets: DashboardWidget[],
  charts: ChartItem[] = [],
  hiddenIds: Set<string> = new Set(),
): Layout {
  const chartByRef = new Map(charts.map((c) => [c.id, c]));
  return widgets.map((w) => {
    const chart = w.type === 'chart' && w.refId ? chartByRef.get(w.refId) : undefined;
    const sized = chart ? withKpiWidgetBounds(w, chart) : w;
    return {
      i: w.id,
      x: sized.x,
      y: sized.y,
      w: sized.w,
      h: sized.h,
      minW: GRID_RESIZE_MIN,
      minH: GRID_RESIZE_MIN,
      static: hiddenIds.has(w.id),
    };
  });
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
