import type { DashboardLayout, DashboardWidget, TabConfig } from '../types/dashboard';
import { parseTabConfig } from './widgetConfig';

function mapTabWidgetDeep(
  w: DashboardWidget,
  tabWidgetId: string,
  tabKey: string,
  update: (widgets: DashboardWidget[]) => DashboardWidget[],
): DashboardWidget {
  if (w.id === tabWidgetId && w.type === 'tab') {
    const cfg = parseTabConfig(w.config);
    return {
      ...w,
      config: {
        ...cfg,
        tabs: (cfg.tabs ?? []).map((tab) =>
          tab.key === tabKey ? { ...tab, widgets: update(tab.widgets ?? []) } : tab,
        ),
      },
    };
  }
  if (w.type !== 'tab') return w;
  const cfg = parseTabConfig(w.config);
  return {
    ...w,
    config: {
      ...cfg,
      tabs: (cfg.tabs ?? []).map((tab) => ({
        ...tab,
        widgets: (tab.widgets ?? []).map((child) =>
          mapTabWidgetDeep(child, tabWidgetId, tabKey, update),
        ),
      })),
    },
  };
}

/** 在 desktop/mobile 根画布（含嵌套 Tab）中更新指定 Tab 页签的 widgets[] */
export function patchTabPaneInLayout(
  layout: DashboardLayout,
  tabWidgetId: string,
  tabKey: string,
  update: (widgets: DashboardWidget[]) => DashboardWidget[],
): DashboardLayout {
  const mapRoots = (widgets: DashboardWidget[]) =>
    widgets.map((w) => mapTabWidgetDeep(w, tabWidgetId, tabKey, update));
  return {
    ...layout,
    widgets: mapRoots(layout.widgets ?? []),
    mobile: layout.mobile
      ? { ...layout.mobile, widgets: mapRoots(layout.mobile.widgets ?? []) }
      : layout.mobile,
  };
}

/** 保存时剥离 Tab 页签废弃字段 widgetIds */
export function stripTabPaneLegacyFields(tab: TabConfig['tabs'][number]): TabConfig['tabs'][number] {
  const { widgetIds: _removed, ...rest } = tab as TabConfig['tabs'][number] & {
    widgetIds?: unknown;
  };
  return rest;
}

/** 在 layout 树中查找 Tab 组件（含嵌套 Tab；可选限定 desktop/mobile 根画布） */
export function findTabWidgetInLayout(
  layout: DashboardLayout,
  tabWidgetId: string,
  layoutMode?: 'desktop' | 'mobile',
): DashboardWidget | undefined {
  const rootLists =
    layoutMode === 'mobile'
      ? [layout.mobile?.widgets ?? []]
      : layoutMode === 'desktop'
        ? [layout.widgets ?? []]
        : [layout.widgets ?? [], layout.mobile?.widgets ?? []];
  for (const roots of rootLists) {
    const found = findTabWidgetDeep(roots, tabWidgetId);
    if (found) return found;
  }
  return undefined;
}

function findTabWidgetDeep(widgets: DashboardWidget[], tabWidgetId: string): DashboardWidget | undefined {
  for (const w of widgets) {
    if (w.id === tabWidgetId && w.type === 'tab') return w;
  }
  for (const w of widgets) {
    if (w.type !== 'tab') continue;
    const cfg = parseTabConfig(w.config);
    for (const tab of cfg.tabs ?? []) {
      const found = findTabWidgetDeep(tab.widgets ?? [], tabWidgetId);
      if (found) return found;
    }
  }
  return undefined;
}

/** 查找 Tab 页签内 widgets（含嵌套 Tab 宿主；可选限定 desktop/mobile 根画布） */
export function findTabPaneWidgets(
  layout: DashboardLayout,
  tabWidgetId: string,
  tabKey: string,
  layoutMode?: 'desktop' | 'mobile',
): DashboardWidget[] {
  const tab = findTabWidgetInLayout(layout, tabWidgetId, layoutMode);
  if (!tab?.config) return [];
  const cfg = parseTabConfig(tab.config);
  return cfg.tabs?.find((t) => t.key === tabKey)?.widgets ?? [];
}

type LegacyTabPane = TabConfig['tabs'][number] & { widgetIds?: string[] };

function processTabWidgetForLegacyMigration(
  w: DashboardWidget,
  pool: Map<string, DashboardWidget>,
  consumed: Set<string>,
): DashboardWidget {
  if (w.type !== 'tab') return w;
  const cfg = parseTabConfig(w.config);
  return {
    ...w,
    config: {
      ...cfg,
      tabs: (cfg.tabs ?? []).map((tab) => {
        const legacy = tab as LegacyTabPane;
        const paneWidgets = [...(tab.widgets ?? [])];
        for (const id of legacy.widgetIds ?? []) {
          if (consumed.has(id)) continue;
          const found = pool.get(id);
          if (found) {
            paneWidgets.push(found);
            consumed.add(id);
          }
        }
        return {
          ...stripTabPaneLegacyFields(tab),
          widgets: paneWidgets.map((child) =>
            processTabWidgetForLegacyMigration(child, pool, consumed),
          ),
        };
      }),
    },
  };
}

/** 读取时将 tab.widgetIds（引用根画布）迁移为 tab.widgets[] 嵌套模型 */
export function migrateTabWidgetIdsToNested(layout: DashboardLayout): DashboardLayout {
  const migrateRootList = (widgets: DashboardWidget[]): DashboardWidget[] => {
    const pool = new Map(widgets.map((w) => [w.id, w]));
    const consumed = new Set<string>();
    const migrated = widgets.map((w) => processTabWidgetForLegacyMigration(w, pool, consumed));
    return migrated.filter((w) => !consumed.has(w.id));
  };
  return {
    ...layout,
    widgets: migrateRootList(layout.widgets ?? []),
    mobile: layout.mobile
      ? { ...layout.mobile, widgets: migrateRootList(layout.mobile.widgets ?? []) }
      : layout.mobile,
  };
}
