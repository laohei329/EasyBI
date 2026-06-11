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
  DashboardWidget,
  DividerConfig,
  FilterConfig,
  ImageConfig,
  TabConfig,
  TextConfig,
  WebConfig,
} from '../../types/dashboard';
import type { DashboardSetState, DashboardGetState } from './types';
import { commitHistorySnapshot, recordCurrentHistory } from './historyHelpers';

export function createWidgetActions(set: DashboardSetState, get: DashboardGetState) {
  return {
    addChart: (
      chartType: ChartType,
      datasetId: string,
      title?: string,
      configPatch?: Partial<ChartConfig>,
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
      const layoutConfig = syncLayoutWidgets(get().layoutConfig, charts);
      set({ charts, layoutConfig, dirty: true });
      recordCurrentHistory(get, set);
    },

    addTabWidget: (tabs: TabConfig['tabs']) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const widgets = get().layoutConfig.widgets;
      const y = widgets.reduce((max, w) => Math.max(max, w.y + w.h), 0);
      const tabConfig: TabConfig = { tabs };
      const widget: DashboardWidget = {
        id: widgetId,
        type: 'tab',
        x: 0,
        y,
        w: 12,
        h: 1,
        config: tabConfig,
      };
      const tabActiveKeys = { ...get().tabActiveKeys, [widgetId]: tabs[0]?.key ?? '' };
      set({
        layoutConfig: { ...get().layoutConfig, widgets: [...widgets, widget] },
        tabActiveKeys,
        dirty: true,
      });
      recordCurrentHistory(get, set);
    },

    setTabActiveKey: (tabWidgetId: string, tabKey: string) => {
      set({ tabActiveKeys: { ...get().tabActiveKeys, [tabWidgetId]: tabKey } });
    },

    addTextWidget: (config?: Partial<TextConfig>) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const widgets = get().layoutConfig.widgets;
      const y = widgets.reduce((max, w) => Math.max(max, w.y + w.h), 0);
      const textConfig: TextConfig = {
        content: config?.content ?? '文本内容',
        fontSize: config?.fontSize ?? 14,
        align: config?.align ?? 'left',
      };
      const widget: DashboardWidget = {
        id: widgetId,
        type: 'text',
        x: 0,
        y,
        w: 6,
        h: 2,
        config: textConfig,
      };
      set({
        layoutConfig: { ...get().layoutConfig, widgets: [...widgets, widget] },
        dirty: true,
      });
      recordCurrentHistory(get, set);
    },

    addImageWidget: (config?: Partial<ImageConfig>) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const widgets = get().layoutConfig.widgets;
      const y = widgets.reduce((max, w) => Math.max(max, w.y + w.h), 0);
      const imageConfig: ImageConfig = {
        url: config?.url ?? 'https://via.placeholder.com/400x200?text=EasyBI',
        alt: config?.alt ?? '图片',
        objectFit: config?.objectFit ?? 'contain',
      };
      const widget: DashboardWidget = {
        id: widgetId,
        type: 'image',
        x: 0,
        y,
        w: 4,
        h: 4,
        config: imageConfig,
      };
      set({
        layoutConfig: { ...get().layoutConfig, widgets: [...widgets, widget] },
        dirty: true,
      });
      recordCurrentHistory(get, set);
    },

    addDividerWidget: (config?: Partial<DividerConfig>) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const widgets = get().layoutConfig.widgets;
      const y = widgets.reduce((max, w) => Math.max(max, w.y + w.h), 0);
      const dividerConfig: DividerConfig = {
        orientation: config?.orientation ?? 'horizontal',
        color: config?.color ?? '#d9d9d9',
        thickness: config?.thickness ?? 2,
      };
      const widget: DashboardWidget = {
        id: widgetId,
        type: 'divider',
        x: 0,
        y,
        w: 12,
        h: 1,
        config: dividerConfig,
      };
      set({
        layoutConfig: { ...get().layoutConfig, widgets: [...widgets, widget] },
        dirty: true,
      });
      recordCurrentHistory(get, set);
    },

    addWebWidget: (config?: Partial<WebConfig>) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const widgets = get().layoutConfig.widgets;
      const y = widgets.reduce((max, w) => Math.max(max, w.y + w.h), 0);
      const webConfig: WebConfig = {
        url: config?.url ?? '',
        title: config?.title ?? 'Web 页面',
      };
      const widget: DashboardWidget = {
        id: widgetId,
        type: 'web',
        x: 0,
        y,
        w: 6,
        h: 6,
        config: webConfig,
      };
      set({
        layoutConfig: { ...get().layoutConfig, widgets: [...widgets, widget] },
        dirty: true,
      });
      recordCurrentHistory(get, set);
    },

    addFilterWidget: (config: FilterConfig) => {
      commitHistorySnapshot(get, set);
      const widgetId = newWidgetId();
      const widgets = get().layoutConfig.widgets;
      const y = widgets.reduce((max, w) => Math.max(max, w.y + w.h), 0);
      const widget: DashboardWidget = {
        id: widgetId,
        type: 'filter',
        x: 0,
        y,
        w: 4,
        h: 2,
        config,
      };
      set({
        layoutConfig: {
          ...get().layoutConfig,
          widgets: [...widgets, widget],
        },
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
          const cfg = w.config as unknown as TabConfig;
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
