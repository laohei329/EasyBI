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
import { defaultWidgetSize, withWidgetMinSizes } from '../../utils/dashboardLayoutUtils';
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
      set({ tabActiveKeys: { ...get().tabActiveKeys, [tabWidgetId]: tabKey } });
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
      const widget = get().layoutConfig.widgets.find((w) => w.id === widgetId);
      let globalFilters = get().globalFilters;
      if (widget?.type === 'filter' && typeof config.fieldName === 'string' && config.fieldName) {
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
      const widgets = get().layoutConfig.widgets.map((w) =>
        w.id === widgetId ? { ...w, config: { ...(w.config as object), ...config } } : w,
      );
      set({ layoutConfig: { ...get().layoutConfig, widgets }, globalFilters, dirty: true });
    },

    updateWidgetLinkage: (
      widgetId: string,
      patch: {
        linkageOutput?: import('../../types/dashboard').LinkageRule[];
        linkageInput?: import('../../types/dashboard').LinkageRule[];
      },
    ) => {
      get().ensureWidgetEditHistory(widgetId);
      const widgets = get().layoutConfig.widgets.map((w) =>
        w.id === widgetId ? { ...w, ...patch } : w,
      );
      set({ layoutConfig: { ...get().layoutConfig, widgets }, dirty: true });
    },

    removeWidget: (widgetId: string) => {
      commitHistorySnapshot(get, set);
      const widget = get().layoutConfig.widgets.find((w) => w.id === widgetId);
      let charts = get().charts;
      if (widget?.type === 'chart' && widget.refId) {
        charts = charts.filter((c) => c.id !== widget.refId);
      }
      let globalFilters = get().globalFilters;
      if (widget?.type === 'filter') {
        globalFilters = globalFilters.filter((f) => f.widgetId !== widgetId);
      }
      const widgets = get().layoutConfig.widgets
        .filter((w) => w.id !== widgetId)
        .map((w) => {
          if (w.type !== 'tab') return w;
          const cfg = parseTabConfig(w.config);
          return {
            ...w,
            config: {
              ...cfg,
              tabs: (cfg.tabs ?? []).map((tab) => ({
                ...tab,
                widgetIds: (tab.widgetIds ?? []).filter((id) => id !== widgetId),
              })),
            },
          };
        });
      set({
        charts,
        globalFilters,
        layoutConfig: { ...get().layoutConfig, widgets },
        selectedWidgetId: get().selectedWidgetId === widgetId ? null : get().selectedWidgetId,
        configWidgetId: get().configWidgetId === widgetId ? null : get().configWidgetId,
        dirty: true,
      });
      recordCurrentHistory(get, set);
    },
  };
}
