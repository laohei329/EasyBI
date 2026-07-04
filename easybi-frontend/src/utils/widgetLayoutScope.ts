import type { DashboardLayout, DashboardWidget, TabConfig } from '../types/dashboard';
import { activeLayoutWidgets } from './dashboardLayoutUtils';

export type WidgetCanvasKind = 'root' | 'mobile' | 'tab';

export interface WidgetCanvasScope {
  kind: WidgetCanvasKind;
  tabWidgetId?: string;
  tabKey?: string;
}

export interface ScopedWidgets {
  scope: WidgetCanvasScope;
  widgets: DashboardWidget[];
}

function tabPaneWidgets(
  layout: DashboardLayout,
  tabWidgetId: string,
  tabKey: string,
): DashboardWidget[] {
  const tab = layout.widgets.find((w) => w.id === tabWidgetId && w.type === 'tab');
  if (!tab?.config) return [];
  const cfg = tab.config as TabConfig;
  return cfg.tabs?.find((t) => t.key === tabKey)?.widgets ?? [];
}

/** 定位 widget 所在的画布（根 / 移动 / Tab 页签内） */
export function findWidgetScope(
  layout: DashboardLayout,
  widgetId: string,
  layoutMode: 'desktop' | 'mobile' = 'desktop',
): WidgetCanvasScope | null {
  if (layoutMode === 'mobile') {
    const mobile = layout.mobile?.widgets ?? [];
    if (mobile.some((w) => w.id === widgetId)) return { kind: 'mobile' };
  }

  if ((layout.widgets ?? []).some((w) => w.id === widgetId)) {
    return { kind: 'root' };
  }

  for (const w of layout.widgets ?? []) {
    if (w.type !== 'tab' || !w.config) continue;
    const cfg = w.config as TabConfig;
    for (const tab of cfg.tabs ?? []) {
      if ((tab.widgets ?? []).some((cw) => cw.id === widgetId)) {
        return { kind: 'tab', tabWidgetId: w.id, tabKey: tab.key };
      }
    }
  }

  return null;
}

export function getScopedWidgets(
  layout: DashboardLayout,
  scope: WidgetCanvasScope,
): DashboardWidget[] {
  if (scope.kind === 'mobile') return layout.mobile?.widgets ?? [];
  if (scope.kind === 'tab' && scope.tabWidgetId && scope.tabKey) {
    return tabPaneWidgets(layout, scope.tabWidgetId, scope.tabKey);
  }
  return layout.widgets ?? [];
}

export function resolvePrimaryScope(
  layout: DashboardLayout,
  widgetIds: string[],
  layoutMode: 'desktop' | 'mobile',
): WidgetCanvasScope | null {
  for (const id of widgetIds) {
    const scope = findWidgetScope(layout, id, layoutMode);
    if (scope) return scope;
  }
  return null;
}

export function setScopedWidgets(
  layout: DashboardLayout,
  scope: WidgetCanvasScope,
  widgets: DashboardWidget[],
): DashboardLayout {
  if (scope.kind === 'mobile') {
    return { ...layout, mobile: { ...layout.mobile, widgets } };
  }
  if (scope.kind === 'tab' && scope.tabWidgetId && scope.tabKey) {
    const nextRoot = layout.widgets.map((w) => {
      if (w.id !== scope.tabWidgetId || w.type !== 'tab') return w;
      const cfg = (w.config ?? {}) as TabConfig;
      return {
        ...w,
        config: {
          ...cfg,
          tabs: (cfg.tabs ?? []).map((tab) =>
            tab.key === scope.tabKey ? { ...tab, widgets } : tab,
          ),
        },
      };
    });
    return { ...layout, widgets: nextRoot };
  }
  return { ...layout, widgets };
}

export function mapScopedWidgets(
  layout: DashboardLayout,
  scope: WidgetCanvasScope,
  mapper: (widgets: DashboardWidget[]) => DashboardWidget[],
): DashboardLayout {
  const current = getScopedWidgets(layout, scope);
  return setScopedWidgets(layout, scope, mapper(current));
}

/** 面板添加时：Tab 内落位应使用页签内 siblings 计算栈底 */
export function getFreeStackSiblings(
  layout: DashboardLayout,
  layoutMode: 'desktop' | 'mobile',
  placement?: { tabWidgetId?: string; tabKey?: string },
): DashboardWidget[] {
  if (placement?.tabWidgetId && placement.tabKey) {
    return tabPaneWidgets(layout, placement.tabWidgetId, placement.tabKey);
  }
  return activeLayoutWidgets(layout, layoutMode);
}
