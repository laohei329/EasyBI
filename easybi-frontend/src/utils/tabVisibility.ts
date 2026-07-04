import type { DashboardLayout, DashboardWidget } from '../types/dashboard';
import { parseTabConfig } from './widgetConfig';

/** 非当前 Tab 页签下的图表 widget id（查询范围 / 旧模型根画布隐藏） */
export function hiddenWidgetIdsByTab(
  layout: DashboardLayout,
  activeTabByWidget: Record<string, string>,
): Set<string> {
  const hidden = new Set<string>();
  for (const w of layout.widgets) {
    if (w.type !== 'tab') continue;
    const cfg = parseTabConfig(w.config);
    const activeKey = activeTabByWidget[w.id] ?? cfg.tabs?.[0]?.key;
    for (const tab of cfg.tabs ?? []) {
      if (tab.key === activeKey) continue;
      for (const wid of tab.widgetIds ?? []) {
        hidden.add(wid);
      }
      for (const child of tab.widgets ?? []) {
        if (child.type === 'chart') hidden.add(child.id);
      }
    }
  }
  return hidden;
}

export function isWidgetVisible(widget: DashboardWidget, hidden: Set<string>): boolean {
  if (widget.type === 'tab') return true;
  return !hidden.has(widget.id);
}
