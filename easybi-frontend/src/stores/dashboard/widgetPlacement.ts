import type { DashboardLayout, DashboardWidget, TabConfig } from '../../types/dashboard';
import {
  activeLayoutWidgets,
  defaultWidgetSize,
  type GridPlacement,
  withWidgetMinSizes,
} from '../../utils/dashboardLayoutUtils';
import {
  applyFreeWidgetPlacement,
  isFreePositionMode,
} from '../../utils/layoutFree';

export function stackY(widgets: DashboardWidget[]): number {
  return widgets.reduce((max, w) => Math.max(max, w.y + w.h), 0);
}

export function resolveXY(
  layoutConfig: DashboardLayout,
  layoutMode: 'desktop' | 'mobile',
  placement: GridPlacement | undefined,
  _size: { w: number; h: number },
): { x: number; y: number } {
  if (placement) {
    return { x: placement.x, y: placement.y };
  }
  const widgets = activeLayoutWidgets(layoutConfig, layoutMode);
  return { x: 0, y: stackY(widgets) };
}

export function insertWidget(
  layoutConfig: DashboardLayout,
  layoutMode: 'desktop' | 'mobile',
  widget: DashboardWidget,
  placement?: GridPlacement,
  canvasWidth?: number,
): DashboardLayout {
  const size = defaultWidgetSize(widget.type);
  const { x, y } = resolveXY(layoutConfig, layoutMode, placement, size);
  let placed = withWidgetMinSizes({
    ...widget,
    x,
    y,
    w: widget.w ?? size.w,
    h: widget.h ?? size.h,
  });

  if (isFreePositionMode(layoutConfig)) {
    const width = canvasWidth ?? layoutConfig.grid?.designWidth ?? 1200;
    placed = applyFreeWidgetPlacement(placed, layoutConfig, layoutMode, placement, width);
  }

  if (placement?.tabWidgetId && placement.tabKey) {
    return insertIntoTabPane(layoutConfig, placement.tabWidgetId, placement.tabKey, placed);
  }

  if (layoutMode === 'mobile') {
    return {
      ...layoutConfig,
      mobile: {
        ...layoutConfig.mobile,
        widgets: [...(layoutConfig.mobile?.widgets ?? []), placed],
      },
    };
  }

  return {
    ...layoutConfig,
    widgets: [...layoutConfig.widgets, placed],
  };
}

export function insertIntoTabPane(
  layoutConfig: DashboardLayout,
  tabWidgetId: string,
  tabKey: string,
  widget: DashboardWidget,
): DashboardLayout {
  const widgets = layoutConfig.widgets.map((w) => {
    if (w.id !== tabWidgetId || w.type !== 'tab') return w;
    const cfg = (w.config ?? {}) as TabConfig;
    return {
      ...w,
      config: {
        ...cfg,
        tabs: (cfg.tabs ?? []).map((tab) =>
          tab.key === tabKey
            ? { ...tab, widgets: [...(tab.widgets ?? []), widget] }
            : tab,
        ),
      },
    };
  });
  return { ...layoutConfig, widgets };
}

export function updateTabPaneWidgets(
  layoutConfig: DashboardLayout,
  tabWidgetId: string,
  tabKey: string,
  paneWidgets: DashboardWidget[],
): DashboardLayout {
  const widgets = layoutConfig.widgets.map((w) => {
    if (w.id !== tabWidgetId || w.type !== 'tab') return w;
    const cfg = (w.config ?? {}) as TabConfig;
    return {
      ...w,
      config: {
        ...cfg,
        tabs: (cfg.tabs ?? []).map((tab) =>
          tab.key === tabKey ? { ...tab, widgets: paneWidgets } : tab,
        ),
      },
    };
  });
  return { ...layoutConfig, widgets };
}
