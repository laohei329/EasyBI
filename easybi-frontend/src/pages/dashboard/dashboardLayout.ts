import { defaultChartConfig, getChartPlugin } from '../../plugins/charts/registry';
import type { ChartType } from '../../types/chart';
import type { ChartItem, DashboardLayout, DashboardWidget, TabConfig } from '../../types/dashboard';
import { defaultWidgetSize, flattenLayoutWidgets, pruneOrphanCharts, withWidgetMinSizes } from '../../utils/dashboardLayoutUtils';
import { migrateLayoutConfig } from '../../utils/configMigrationCore';
import { resolveKpiWidgetBounds, withKpiWidgetBounds, isKpiChart } from '../../utils/kpiWidgetLayout';

const DEFAULT_GRID = { cols: 12, rowHeight: 30, compactType: 'vertical' as const, margin: [8, 8] };

export function defaultLayout(): DashboardLayout {
  return { grid: { ...DEFAULT_GRID, margin: [8, 8] }, background: '#f5f5f5', widgets: [] };
}

export function findChartWidgetInLayout(
  layout: DashboardLayout,
  chart: ChartItem,
): DashboardWidget | undefined {
  return flattenLayoutWidgets(layout).find(
    (w) => w.type === 'chart' && (w.refId === chart.id || w.id === chart.widgetId),
  );
}

function chartWidgetOnlyInNestedTab(layout: DashboardLayout, chart: ChartItem): boolean {
  const inRoot = layout.widgets.some(
    (w) => w.type === 'chart' && (w.refId === chart.id || w.id === chart.widgetId),
  );
  if (inRoot) return false;
  return findChartWidgetInLayout(layout, chart) != null;
}

function mapTabPaneWidgets(
  widgets: DashboardWidget[],
  chart: ChartItem,
): DashboardWidget[] {
  return widgets.map((tw) => {
    if (tw.type === 'tab') {
      const cfg = (tw.config ?? {}) as TabConfig;
      return {
        ...tw,
        config: {
          ...cfg,
          tabs: (cfg.tabs ?? []).map((tab) => ({
            ...tab,
            widgets: mapTabPaneWidgets(tab.widgets ?? [], chart),
          })),
        },
      };
    }
    if (tw.type !== 'chart') return tw;
    if (tw.refId !== chart.id && tw.id !== chart.widgetId) return tw;
    return withKpiWidgetBounds(
      withWidgetMinSizes({
        ...tw,
        id: chart.widgetId,
        type: 'chart',
        refId: chart.id,
      }),
      chart,
    );
  });
}

/** 同步 Tab / mobile 内嵌 chart widget 的 id、refId（不复制到根画布）。 */
function syncChartInWidgetList(widgets: DashboardWidget[], chart: ChartItem): DashboardWidget[] {
  return widgets.map((w) => {
    if (w.type === 'tab') {
      const cfg = (w.config ?? {}) as TabConfig;
      return {
        ...w,
        config: {
          ...cfg,
          tabs: (cfg.tabs ?? []).map((tab) => ({
            ...tab,
            widgets: mapTabPaneWidgets(tab.widgets ?? [], chart),
          })),
        },
      };
    }
    if (w.type !== 'chart' || (w.refId !== chart.id && w.id !== chart.widgetId)) {
      return w;
    }
    return withKpiWidgetBounds(
      withWidgetMinSizes({
        ...w,
        id: chart.widgetId,
        type: 'chart',
        refId: chart.id,
      }),
      chart,
    );
  });
}

function syncNestedChartWidgets(layout: DashboardLayout, charts: ChartItem[]): DashboardLayout {
  let next = layout;
  for (const chart of charts) {
    next = {
      ...next,
      widgets: syncChartInWidgetList(next.widgets ?? [], chart),
      mobile: next.mobile
        ? { ...next.mobile, widgets: syncChartInWidgetList(next.mobile.widgets ?? [], chart) }
        : next.mobile,
    };
  }
  return next;
}

/**
 * 根据图表列表同步根画布 chart widget（保留 filter/tab/text 等）。
 * 仅存在于 Tab/mobile 内的图表不会重复插入根 widgets。
 */
export function syncLayoutWidgets(
  layout: DashboardLayout,
  charts: ChartItem[],
): DashboardLayout {
  const synced = syncNestedChartWidgets(layout, charts);

  const nonChartWidgets = synced.widgets.filter((w) => w.type !== 'chart');
  const rootCharts = charts.filter((chart) => !chartWidgetOnlyInNestedTab(synced, chart));

  const chartWidgets: DashboardWidget[] = rootCharts.map((chart) => {
    const existing = synced.widgets.find(
      (w) => w.type === 'chart' && (w.refId === chart.id || w.id === chart.widgetId),
    );
    if (existing) {
      return withKpiWidgetBounds(
        withWidgetMinSizes({
          ...existing,
          id: chart.widgetId,
          type: 'chart',
          refId: chart.id,
        }),
        chart,
      );
    }
    const kpiBounds = isKpiChart(chart) ? resolveKpiWidgetBounds(chart.config) : null;
    const size = kpiBounds
      ? { w: kpiBounds.defaultW, h: kpiBounds.defaultH }
      : defaultWidgetSize('chart');
    const allRoot = [...nonChartWidgets, ...synced.widgets.filter((w) => w.type === 'chart')];
    const y = allRoot.reduce((max, w) => Math.max(max, w.y + w.h), 0);
    const chartCount = rootCharts.indexOf(chart);
    return withKpiWidgetBounds(
      withWidgetMinSizes({
        id: chart.widgetId,
        type: 'chart',
        refId: chart.id,
        x: (chartCount % 2) * 6,
        y,
        w: size.w,
        h: size.h,
      }),
      chart,
    );
  });

  return {
    ...synced,
    grid: synced.grid ?? DEFAULT_GRID,
    background: synced.background,
    widgets: [...nonChartWidgets, ...chartWidgets],
  };
}

export function newChartId(): string {
  return crypto.randomUUID();
}

export function newWidgetId(): string {
  return `w-${crypto.randomUUID().slice(0, 8)}`;
}

/** 保存前：sync layout ↔ charts、legacy 迁移、剔除 orphan charts */
export function prepareDashboardForSave(
  layoutConfig: DashboardLayout,
  charts: ChartItem[],
): { layoutConfig: DashboardLayout; charts: ChartItem[] } {
  const synced = syncLayoutWidgets(layoutConfig, charts);
  const migrated = migrateLayoutConfig(synced);
  return { layoutConfig: migrated, charts: pruneOrphanCharts(migrated, charts) };
}

export function emptyChartConfig(chartType: ChartType): ChartItem['config'] {
  return defaultChartConfig(chartType) as ChartItem['config'];
}

export function defaultChartType(): ChartType {
  return getChartPlugin('bar')!.type;
}

/** 新建 Tab 页签默认结构 */
export function defaultTabPanes(): TabConfig['tabs'] {
  return [
    { key: 'tab1', label: '页签一', widgets: [] },
    { key: 'tab2', label: '页签二', widgets: [] },
  ];
}
