import type { DashboardLayout, DashboardWidget } from '../types/dashboard';
import { activeLayoutWidgets, viewerLayoutWidgets } from './dashboardLayoutUtils';
import { parseTabConfig } from './widgetConfig';

export interface TabVisibilityScopeOptions {
  layoutMode?: 'desktop' | 'mobile';
  viewportWidth?: number;
}

/** 隐藏 Tab 子树内全部非 Tab 容器 widget（外层非激活页签内嵌套 Tab 时整棵隐藏） */
function hideTabSubtree(tabWidget: DashboardWidget, hidden: Set<string>): void {
  if (tabWidget.type !== 'tab') return;
  const cfg = parseTabConfig(tabWidget.config);
  for (const tab of cfg.tabs ?? []) {
    for (const child of tab.widgets ?? []) {
      if (child.type === 'tab') {
        hideTabSubtree(child, hidden);
      } else {
        hidden.add(child.id);
      }
    }
  }
}

function hideWidgetsInPane(
  widgets: DashboardWidget[],
  hidden: Set<string>,
): void {
  for (const child of widgets) {
    if (child.type === 'tab') {
      hideTabSubtree(child, hidden);
    } else {
      hidden.add(child.id);
    }
  }
}

function scanActivePaneForNestedTabs(
  widgets: DashboardWidget[],
  activeTabByWidget: Record<string, string>,
  hidden: Set<string>,
): void {
  for (const w of widgets) {
    if (w.type === 'tab') processTabWidget(w, activeTabByWidget, hidden);
  }
}

function processTabWidget(
  w: DashboardWidget,
  activeTabByWidget: Record<string, string>,
  hidden: Set<string>,
): void {
  if (w.type !== 'tab') return;
  const cfg = parseTabConfig(w.config);
  const activeKey = activeTabByWidget[w.id] ?? cfg.tabs?.[0]?.key;
  for (const tab of cfg.tabs ?? []) {
    if (tab.key === activeKey) {
      scanActivePaneForNestedTabs(tab.widgets ?? [], activeTabByWidget, hidden);
    } else {
      hideWidgetsInPane(tab.widgets ?? [], hidden);
    }
  }
}

function collectHiddenTabChartIds(
  widgets: DashboardWidget[],
  activeTabByWidget: Record<string, string>,
  hidden: Set<string>,
): void {
  for (const w of widgets) {
    if (w.type === 'tab') processTabWidget(w, activeTabByWidget, hidden);
  }
}

/** 非当前 Tab 页签下的 widget id（含 chart/filter 等，嵌套 Tab）；限定当前画布 roots */
export function hiddenWidgetIdsByTab(
  layout: DashboardLayout,
  activeTabByWidget: Record<string, string>,
  options: TabVisibilityScopeOptions = {},
): Set<string> {
  const roots =
    options.viewportWidth != null
      ? viewerLayoutWidgets(layout, options.viewportWidth)
      : activeLayoutWidgets(layout, options.layoutMode ?? 'desktop');
  const hidden = new Set<string>();
  collectHiddenTabChartIds(roots, activeTabByWidget, hidden);
  return hidden;
}

export function isWidgetVisible(widget: DashboardWidget, hidden: Set<string>): boolean {
  if (widget.type === 'tab') return true;
  return !hidden.has(widget.id);
}

/** 初始化 Tab 组件默认激活页签（含 mobile 画布与嵌套 Tab） */
export function defaultTabActiveKeys(layout: DashboardLayout): Record<string, string> {
  const tabs: Record<string, string> = {};
  const scan = (widgets: DashboardWidget[]) => {
    for (const w of widgets) {
      if (w.type !== 'tab') continue;
      const cfg = parseTabConfig(w.config);
      tabs[w.id] = cfg.tabs?.[0]?.key ?? '';
      for (const tab of cfg.tabs ?? []) {
        scan(tab.widgets ?? []);
      }
    }
  };
  scan(layout.widgets ?? []);
  scan(layout.mobile?.widgets ?? []);
  return tabs;
}
