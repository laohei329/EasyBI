import type { DashboardLayout, DashboardWidget } from '../types/dashboard';
import type { TabConfig } from '../types/dashboard';

/** 非当前 Tab 页签下的子组件 id（画布不渲染） */
export function hiddenWidgetIdsByTab(
  layout: DashboardLayout,
  activeTabByWidget: Record<string, string>,
): Set<string> {
  const hidden = new Set<string>();
  for (const w of layout.widgets) {
    if (w.type !== 'tab') continue;
    const cfg = (w.config ?? {}) as unknown as TabConfig;
    const activeKey = activeTabByWidget[w.id] ?? cfg.tabs?.[0]?.key;
    for (const tab of cfg.tabs ?? []) {
      if (tab.key === activeKey) continue;
      for (const wid of tab.widgetIds ?? []) {
        hidden.add(wid);
      }
    }
  }
  return hidden;
}

export function isWidgetVisible(widget: DashboardWidget, hidden: Set<string>): boolean {
  if (widget.type === 'tab') return true;
  return !hidden.has(widget.id);
}
