import { useMemo } from 'react';
import { hiddenWidgetIdsByTab, isWidgetVisible } from '../utils/tabVisibility';
import type { DashboardLayout } from '../types/dashboard';
import { activeLayoutWidgets } from '../utils/dashboardLayoutUtils';
import { ensureWidgetFree } from '../utils/layoutFree';

export interface UseDashboardCanvasModelOptions {
  nested?: boolean;
  layoutMode?: 'desktop' | 'mobile';
  tabActiveKeys?: Record<string, string>;
  selectedWidgetId?: string | null;
  selectedWidgetIds?: string[];
  /** 自由画布：为可见 widget 补全 free 矩形 */
  ensureFreeRects?: boolean;
  canvasWidth?: number;
}

export function useDashboardCanvasModel(
  layout: DashboardLayout,
  options: UseDashboardCanvasModelOptions = {},
) {
  const {
    nested = false,
    layoutMode = 'desktop',
    tabActiveKeys = {},
    selectedWidgetId,
    selectedWidgetIds = [],
    ensureFreeRects = false,
    canvasWidth = layout.grid?.designWidth ?? 1200,
  } = options;

  const canvasWidgets = useMemo(
    () => (nested ? layout.widgets : activeLayoutWidgets(layout, layoutMode)),
    [nested, layout, layoutMode],
  );

  const hiddenIds = useMemo(
    () => (nested ? new Set<string>() : hiddenWidgetIdsByTab(layout, tabActiveKeys, { layoutMode })),
    [nested, layout, tabActiveKeys],
  );

  const visibleWidgets = useMemo(() => {
    const filtered = canvasWidgets.filter((w) => isWidgetVisible(w, hiddenIds));
    if (!ensureFreeRects) return filtered;
    return filtered.map((w) => ensureWidgetFree(w, layout, canvasWidth));
  }, [canvasWidgets, hiddenIds, ensureFreeRects, layout, canvasWidth]);

  const selectionSet = useMemo(() => {
    const ids = selectedWidgetIds.length
      ? selectedWidgetIds
      : selectedWidgetId
        ? [selectedWidgetId]
        : [];
    return new Set(ids);
  }, [selectedWidgetIds, selectedWidgetId]);

  return { canvasWidgets, hiddenIds, visibleWidgets, selectionSet };
}
