import type { DashboardLayout, DashboardWidget, TabConfig } from '../types/dashboard';
import { activeLayoutWidgets } from './dashboardLayoutUtils';
import { findTabPaneWidgets, patchTabPaneInLayout } from './tabLayoutUtils';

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

function findInTabTrees(
  widgets: DashboardWidget[],
  widgetId: string,
): WidgetCanvasScope | null {
  for (const w of widgets) {
    if (w.type !== 'tab' || !w.config) continue;
    const cfg = w.config as TabConfig;
    for (const tab of cfg.tabs ?? []) {
      if ((tab.widgets ?? []).some((cw) => cw.id === widgetId)) {
        return { kind: 'tab', tabWidgetId: w.id, tabKey: tab.key };
      }
      const nested = findInTabTrees(tab.widgets ?? [], widgetId);
      if (nested) return nested;
    }
  }
  return null;
}

function findWidgetScopeInRoots(
  roots: DashboardWidget[],
  widgetId: string,
  hostKind: 'root' | 'mobile',
): WidgetCanvasScope | null {
  if (roots.some((w) => w.id === widgetId)) {
    return hostKind === 'mobile' ? { kind: 'mobile' } : { kind: 'root' };
  }
  return findInTabTrees(roots, widgetId);
}

/** 定位 widget 所在的画布（根 / 移动 / Tab 页签内，含嵌套 Tab） */
export function findWidgetScope(
  layout: DashboardLayout,
  widgetId: string,
  layoutMode: 'desktop' | 'mobile' = 'desktop',
): WidgetCanvasScope | null {
  if (layoutMode === 'mobile') {
    return findWidgetScopeInRoots(layout.mobile?.widgets ?? [], widgetId, 'mobile');
  }
  return findWidgetScopeInRoots(layout.widgets ?? [], widgetId, 'root');
}

export function getScopedWidgets(
  layout: DashboardLayout,
  scope: WidgetCanvasScope,
  layoutMode: 'desktop' | 'mobile' = 'desktop',
): DashboardWidget[] {
  if (scope.kind === 'mobile') return layout.mobile?.widgets ?? [];
  if (scope.kind === 'tab' && scope.tabWidgetId && scope.tabKey) {
    return findTabPaneWidgets(layout, scope.tabWidgetId, scope.tabKey, layoutMode);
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
    return patchTabPaneInLayout(layout, scope.tabWidgetId, scope.tabKey, () => widgets);
  }
  return { ...layout, widgets };
}

export function mapScopedWidgets(
  layout: DashboardLayout,
  scope: WidgetCanvasScope,
  mapper: (widgets: DashboardWidget[]) => DashboardWidget[],
  layoutMode: 'desktop' | 'mobile' = 'desktop',
): DashboardLayout {
  const current = getScopedWidgets(layout, scope, layoutMode);
  return setScopedWidgets(layout, scope, mapper(current));
}

/** 面板添加时：Tab 内落位应使用页签内 siblings 计算栈底 */
export function getFreeStackSiblings(
  layout: DashboardLayout,
  layoutMode: 'desktop' | 'mobile',
  placement?: { tabWidgetId?: string; tabKey?: string },
): DashboardWidget[] {
  if (placement?.tabWidgetId && placement.tabKey) {
    return findTabPaneWidgets(layout, placement.tabWidgetId, placement.tabKey, layoutMode);
  }
  return activeLayoutWidgets(layout, layoutMode);
}
