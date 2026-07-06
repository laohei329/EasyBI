import {
  emptyChartConfig,
  newChartId,
  newWidgetId,
  syncLayoutWidgets,
} from '../../pages/dashboard/dashboardLayout';
import { getChartPlugin } from '../../plugins/charts/registry';
import type { ChartType } from '../../types/chart';
import type { ChartConfig } from '../../types/chart';
import type {
  ChartItem,
  DashboardWidget,
  DividerConfig,
  FilterConfig,
  ImageConfig,
  TabConfig,
  TextConfig,
  WebConfig,
} from '../../types/dashboard';
import type { GridPlacement } from '../../utils/dashboardLayoutUtils';
import { defaultWidgetSize, collectWidgetDescendants, findLayoutWidget, patchWidgetInLayout, purgeLayoutReferences, removeWidgetFromLayout, withWidgetMinSizes } from '../../utils/dashboardLayoutUtils';
import { isKpiChart, resolveKpiWidgetBounds } from '../../utils/kpiWidgetLayout';
import { applyFreeWidgetPlacement, isFreePositionMode } from '../../utils/layoutFree';
import { parseTabConfig } from '../../utils/widgetConfig';
import type { DashboardSetState, DashboardGetState } from './types';
import { commitHistorySnapshot, recordCurrentHistory } from './historyHelpers';
import { insertWidget, insertIntoTabPane, resolveXY, updateTabPaneWidgets } from './widgetPlacement';

function layoutCanvasWidth(layoutConfig: ReturnType<DashboardGetState>['layoutConfig']): number {
  return layoutConfig.grid?.designWidth ?? 1200;
}

function finalizeWidgetPlacement(
  widget: DashboardWidget,
  layoutConfig: ReturnType<DashboardGetState>['layoutConfig'],
  layoutMode: ReturnType<DashboardGetState>['layoutMode'],
  placement?: GridPlacement,
  chart?: ChartItem | null,
): DashboardWidget {
  const placed = withWidgetMinSizes(widget);
  if (!isFreePositionMode(layoutConfig)) return placed;
  return applyFreeWidgetPlacement(
    placed,
    layoutConfig,
    layoutMode,
    placement,
    layoutCanvasWidth(layoutConfig),
    chart,
  );
}

export function createWidgetActions(set: DashboardSetState, get: DashboardGetState) {
  return {
    addChart: (
      chartType: ChartType,
      datasetId: string,
      title?: string,
      configPatch?: Partial<ChartConfig>,
      placement?: GridPlacement,
    ) => {
      commitHistorySnapshot(get, set);
      const chartId = newChartId();
      const widgetId = newWidgetId();
      const baseConfig = emptyChartConfig(chartType);
      const chart = {
        id: chartId,
        widgetId,
        datasetId,
        chartType,
        title: title ?? getChartPlugin(chartType)?.label ?? '新图表',
        config: configPatch ? { ...baseConfig, ...configPatch, chartType } : baseConfig,
      };
      const charts = [...get().charts, chart];
      const mode = get().layoutMode;
      const kpiBounds = isKpiChart(chart) ? resolveKpiWidgetBounds(chart.config) : null;
      const size = kpiBounds
        ? { w: kpiBounds.defaultW, h: kpiBounds.defaultH }
        : defaultWidgetSize('chart');
      const { x, y } = resolveXY(get().layoutConfig, mode, placement, size);
      const widgetBase = {
        id: widgetId,
        type: 'chart' as const,
        refId: chartId,
        x,
        y,
        w: size.w,
        h: size.h,
      };

      const layoutConfig0 = get().layoutConfig;
      if (placement?.tabWidgetId && placement.tabKey) {
        const widget = finalizeWidgetPlacement(widgetBase, layoutConfig0, mode, placement, chart);
        const layoutConfig = insertIntoTabPane(
          layoutConfig0,
          placement.tabWidgetId,
          placement.tabKey,
          widget,
        );
        set({ charts, layoutConfig, dirty: true });
      } else if (mode === 'mobile') {
        const widget = finalizeWidgetPlacement(widgetBase, layoutConfig0, mode, placement, chart);
        set({
          charts,
          layoutConfig: {
            ...layoutConfig0,
            mobile: {
              ...layoutConfig0.mobile,
              widgets: [...(layoutConfig0.mobile?.widgets ?? []), widget],
            },
          },
          dirty: true,
        });
      } else {
        let layoutConfig = syncLayoutWidgets(layoutConfig0, charts);
        layoutConfig = {
          ...layoutConfig,
          widgets: layoutConfig.widgets.map((w) =>
            w.id === widgetId
              ? finalizeWidgetPlacement(
                  { ...w, x, y, w: size.w, h: size.h },
                  layoutConfig,
                  mode,
                  placement,
                  chart,
                )
              : w,
          ),
        };
        set({ charts, layoutConfig, dirty: true });
      }
      recordCurrentHistory(get, set);
    },

    updateTabPaneLayout: (tabWidgetId: string, tabKey: string, widgets: DashboardWidget[]) => {
      const layoutConfig = updateTabPaneWidgets(get().layoutConfig, tabWidgetId, tabKey, widgets);
      set({ layoutConfig, dirty: true, layoutDirty: true });
    },

    commitTabPaneLayout: (tabWidgetId: string, tabKey: string, widgets: DashboardWidget[]) => {
      commitHistorySnapshot(get, set);
      const layoutConfig = updateTabPaneWidgets(get().layoutConfig, tabWidgetId, tabKey, widgets);
      set({ layoutConfig, dirty: true, layoutDirty: true });
    },

    addTabWidget: (tabs: TabConfig['tabs'], placement?: GridPlacement) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const size = defaultWidgetSize('tab');
      const { x, y } = resolveXY(get().layoutConfig, get().layoutMode, placement, size);
      const tabConfig: TabConfig = { tabs };
      const widget: DashboardWidget = withWidgetMinSizes({
        id: widgetId,
        type: 'tab',
        x,
        y,
        w: size.w,
        h: size.h,
        config: tabConfig,
      });
      const tabActiveKeys = { ...get().tabActiveKeys, [widgetId]: tabs[0]?.key ?? '' };
      const layoutConfig = insertWidget(
        get().layoutConfig,
        get().layoutMode,
        widget,
        placement,
        layoutCanvasWidth(get().layoutConfig),
      );
      set({
        layoutConfig,
        tabActiveKeys,
        dirty: true,
        layoutDirty: true,
      });
      recordCurrentHistory(get, set);
    },

    setTabActiveKey: (tabWidgetId: string, tabKey: string) => {
      set({
        tabActiveKeys: { ...get().tabActiveKeys, [tabWidgetId]: tabKey },
        linkageFilter: null,
        linkageHighlight: null,
        drillStacks: {},
      });
    },

    addTextWidget: (config?: Partial<TextConfig>, placement?: GridPlacement) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const size = defaultWidgetSize('text');
      const textConfig: TextConfig = {
        content: config?.content ?? '文本内容',
        fontSize: config?.fontSize ?? 14,
        align: config?.align ?? 'left',
      };
      const widget: DashboardWidget = {
        id: widgetId,
        type: 'text',
        w: size.w,
        h: size.h,
        config: textConfig,
      } as DashboardWidget;
      const layoutConfig = insertWidget(
        get().layoutConfig,
        get().layoutMode,
        widget,
        placement,
        layoutCanvasWidth(get().layoutConfig),
      );
      set({ layoutConfig, dirty: true });
      recordCurrentHistory(get, set);
    },

    addImageWidget: (config?: Partial<ImageConfig>, placement?: GridPlacement) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const size = defaultWidgetSize('image');
      const imageConfig: ImageConfig = {
        url: config?.url ?? 'https://via.placeholder.com/400x200?text=EasyBI',
        alt: config?.alt ?? '图片',
        objectFit: config?.objectFit ?? 'contain',
      };
      const widget: DashboardWidget = {
        id: widgetId,
        type: 'image',
        w: size.w,
        h: size.h,
        config: imageConfig,
      } as DashboardWidget;
      const layoutConfig = insertWidget(
        get().layoutConfig,
        get().layoutMode,
        widget,
        placement,
        layoutCanvasWidth(get().layoutConfig),
      );
      set({ layoutConfig, dirty: true });
      recordCurrentHistory(get, set);
    },

    addDividerWidget: (config?: Partial<DividerConfig>, placement?: GridPlacement) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const size = defaultWidgetSize('divider');
      const dividerConfig: DividerConfig = {
        orientation: config?.orientation ?? 'horizontal',
        color: config?.color ?? '#d9d9d9',
        thickness: config?.thickness ?? 2,
      };
      const widget: DashboardWidget = {
        id: widgetId,
        type: 'divider',
        w: size.w,
        h: size.h,
        config: dividerConfig,
      } as DashboardWidget;
      const layoutConfig = insertWidget(
        get().layoutConfig,
        get().layoutMode,
        widget,
        placement,
        layoutCanvasWidth(get().layoutConfig),
      );
      set({ layoutConfig, dirty: true });
      recordCurrentHistory(get, set);
    },

    addWebWidget: (config?: Partial<WebConfig>, placement?: GridPlacement) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const size = defaultWidgetSize('web');
      const webConfig: WebConfig = {
        url: config?.url ?? '',
        title: config?.title ?? 'Web 页面',
      };
      const widget: DashboardWidget = {
        id: widgetId,
        type: 'web',
        w: size.w,
        h: size.h,
        config: webConfig,
      } as DashboardWidget;
      const layoutConfig = insertWidget(
        get().layoutConfig,
        get().layoutMode,
        widget,
        placement,
        layoutCanvasWidth(get().layoutConfig),
      );
      set({ layoutConfig, dirty: true });
      recordCurrentHistory(get, set);
    },

    addFilterWidget: (config: FilterConfig, placement?: GridPlacement) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const size = defaultWidgetSize('filter');
      const widget: DashboardWidget = {
        id: widgetId,
        type: 'filter',
        w: size.w,
        h: size.h,
        config,
      } as DashboardWidget;
      const layoutConfig = insertWidget(
        get().layoutConfig,
        get().layoutMode,
        widget,
        placement,
        layoutCanvasWidth(get().layoutConfig),
      );
      set({
        layoutConfig,
        globalFilters: [
          ...get().globalFilters,
          { widgetId, fieldName: config.fieldName, value: '', valueTo: '' },
        ],
        dirty: true,
      });
      recordCurrentHistory(get, set);
    },

    updateWidgetConfig: (widgetId: string, config: Record<string, unknown>) => {
      get().ensureWidgetEditHistory(widgetId);
      const layoutConfig = get().layoutConfig;
      const widget = findLayoutWidget(layoutConfig, widgetId);
      if (!widget) return;

      let globalFilters = get().globalFilters;
      if (widget.type === 'filter' && typeof config.fieldName === 'string' && config.fieldName) {
        const fieldName = config.fieldName;
        const existing = globalFilters.find((f) => f.widgetId === widgetId);
        if (existing) {
          globalFilters = globalFilters.map((f) =>
            f.widgetId === widgetId
              ? { ...f, fieldName, value: '', valueTo: '', values: undefined }
              : f,
          );
        } else {
          globalFilters = [...globalFilters, { widgetId, fieldName, value: '', valueTo: '' }];
        }
      }

      const nextLayout = patchWidgetInLayout(layoutConfig, widgetId, {
        config: { ...(widget.config as object), ...config },
      });
      set({ layoutConfig: nextLayout, globalFilters, dirty: true });
    },

    updateWidgetLinkage: (
      widgetId: string,
      patch: {
        linkageOutput?: import('../../types/dashboard').LinkageRule[];
        linkageScope?: import('../../types/dashboard').LinkageScope;
      },
    ) => {
      get().ensureWidgetEditHistory(widgetId);
      const layoutConfig = patchWidgetInLayout(get().layoutConfig, widgetId, patch);
      set({ layoutConfig, dirty: true });
    },

    removeWidget: (widgetId: string) => {
      commitHistorySnapshot(get, set);
      const layoutConfig = get().layoutConfig;
      const widget = findLayoutWidget(layoutConfig, widgetId);
      if (!widget) return;

      const chartsBefore = get().charts;
      const toRemove = collectWidgetDescendants(widget);
      const removedWidgetIds = new Set(toRemove.map((w) => w.id));

      const removedChartIds = new Set<string>();
      for (const w of toRemove) {
        if (w.type !== 'chart') continue;
        const chartId = w.refId ?? chartsBefore.find((c) => c.widgetId === w.id)?.id;
        if (chartId) removedChartIds.add(chartId);
      }
      let charts = chartsBefore.filter((c) => !removedChartIds.has(c.id));

      let globalFilters = get().globalFilters.filter((f) => !removedWidgetIds.has(f.widgetId));

      let nextLayout = removeWidgetFromLayout(layoutConfig, widgetId);
      for (const w of toRemove) {
        const removedChartId =
          w.type === 'chart'
            ? (w.refId ?? chartsBefore.find((c) => c.widgetId === w.id)?.id)
            : undefined;
        nextLayout = purgeLayoutReferences(nextLayout, w.id, removedChartId);
      }
      nextLayout = syncLayoutWidgets(nextLayout, charts);

      set({
        charts,
        globalFilters,
        layoutConfig: nextLayout,
        selectedWidgetId: get().selectedWidgetId === widgetId ? null : get().selectedWidgetId,
        selectedWidgetIds: get().selectedWidgetIds.filter((id) => !removedWidgetIds.has(id)),
        configWidgetId:
          get().configWidgetId && removedWidgetIds.has(get().configWidgetId!)
            ? null
            : get().configWidgetId,
        dirty: true,
      });
      recordCurrentHistory(get, set);
    },
  };
}
