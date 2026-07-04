import type { DashboardLayout, DashboardWidget, TabConfig } from '../types/dashboard';

/**
 * 将 Tab 旧模型 widgetIds（引用根画布）迁移为 tab.widgets[] 嵌套画布。
 * 被迁移的组件从根 widgets 中移除。
 */
export function migrateTabWidgetIdsToNested(layout: DashboardLayout): DashboardLayout {
  const rootById = new Map((layout.widgets ?? []).map((w) => [w.id, w]));
  const removeFromRoot = new Set<string>();

  const widgets = (layout.widgets ?? []).map((w) => {
    if (w.type !== 'tab' || !w.config) return w;
    const cfg = w.config as TabConfig;
    const tabs = (cfg.tabs ?? []).map((tab) => {
      const ids = tab.widgetIds ?? [];
      const existing = tab.widgets ?? [];
      if (!ids.length || existing.length > 0) {
        const { widgetIds: _omit, ...rest } = tab;
        return { ...rest, widgets: existing };
      }
      const nested: DashboardWidget[] = ids
        .map((id) => rootById.get(id))
        .filter((x): x is DashboardWidget => !!x)
        .map((child) => structuredClone(child));
      for (const id of ids) removeFromRoot.add(id);
      const { widgetIds: _omit, ...rest } = tab;
      return { ...rest, widgets: nested };
    });
    return { ...w, config: { tabs } };
  });

  const nextRoot = widgets.filter((w) => !removeFromRoot.has(w.id));
  return { ...layout, widgets: nextRoot };
}
