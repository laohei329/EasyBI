import type { ChartPlugin } from './types';
import type { ChartConfig, ChartConfigFor, ChartType } from '../../types/chart';
import { canonicalChartType } from '../../types/chart';
import type { ChartItem } from '../../types/dashboard';
import { isBarHorizontal } from '../../utils/configMigrationCore';
import { remapChartConfigForTypeChange as remapCore } from './chartConfigRemap';

type PluginLoader = () => Promise<ChartPlugin<ChartType>>;

const CHART_TYPE_LABELS: Record<ChartType, string> = {
  bar: '柱状图',
  line: '折线图',
  area: '面积图',
  pie: '饼图',
  scatter: '散点图',
  radar: '雷达图',
  funnel: '漏斗图',
  combo: '组合图',
  gauge: '仪表盘',
  progress: '进度条',
  table: '表格',
  pivot: '透视表',
  kpi: '指标卡',
  map: '地图',
  heatmap: '热力图',
  wordcloud: '词云',
};

const loaders: Partial<Record<ChartType, PluginLoader>> = {
  bar: () => import('./barPlugin').then((m) => m.barPlugin) as Promise<ChartPlugin<ChartType>>,
  line: () => import('./linePlugin').then((m) => m.linePlugin) as Promise<ChartPlugin<ChartType>>,
  area: () => import('./areaPlugin').then((m) => m.areaPlugin) as Promise<ChartPlugin<ChartType>>,
  pie: () => import('./piePlugin').then((m) => m.piePlugin) as Promise<ChartPlugin<ChartType>>,
  scatter: () => import('./scatterPlugin').then((m) => m.scatterPlugin) as Promise<ChartPlugin<ChartType>>,
  radar: () => import('./radarPlugin').then((m) => m.radarPlugin) as Promise<ChartPlugin<ChartType>>,
  funnel: () => import('./funnelPlugin').then((m) => m.funnelPlugin) as Promise<ChartPlugin<ChartType>>,
  combo: () => import('./comboPlugin').then((m) => m.comboPlugin) as Promise<ChartPlugin<ChartType>>,
  gauge: () => import('./gaugePlugin').then((m) => m.gaugePlugin) as Promise<ChartPlugin<ChartType>>,
  progress: () => import('./progressPlugin').then((m) => m.progressPlugin) as Promise<ChartPlugin<ChartType>>,
  table: () => import('./tablePlugin').then((m) => m.tablePlugin) as Promise<ChartPlugin<ChartType>>,
  pivot: () => import('./pivotPlugin').then((m) => m.pivotPlugin) as Promise<ChartPlugin<ChartType>>,
  kpi: () => import('./kpiPlugin').then((m) => m.kpiPlugin) as Promise<ChartPlugin<ChartType>>,
  map: () => import('./mapPlugin').then((m) => m.mapPlugin) as Promise<ChartPlugin<ChartType>>,
  heatmap: () => import('./heatmapPlugin').then((m) => m.heatmapPlugin) as Promise<ChartPlugin<ChartType>>,
  wordcloud: () => import('./wordcloudPlugin').then((m) => m.wordcloudPlugin) as Promise<ChartPlugin<ChartType>>,
};

const pluginCache = new Map<string, ChartPlugin>();
const loading = new Map<string, Promise<ChartPlugin | undefined>>();

export async function loadChartPlugin<T extends ChartType>(type: T | string): Promise<ChartPlugin<T> | undefined> {
  const canonical = canonicalChartType(type);
  const cached = pluginCache.get(canonical);
  if (cached) {
    return cached as unknown as ChartPlugin<T>;
  }
  const pending = loading.get(canonical);
  if (pending) {
    return (await pending) as ChartPlugin<T> | undefined;
  }
  const loader = loaders[canonical];
  if (!loader) {
    return undefined;
  }
  const promise = loader()
    .then((plugin) => {
      pluginCache.set(canonical, plugin);
      loading.delete(canonical);
      return plugin;
    })
    .catch((err) => {
      loading.delete(canonical);
      throw err;
    });
  loading.set(canonical, promise);
  return (await promise) as unknown as ChartPlugin<T> | undefined;
}

export function preloadChartPlugins(types: ChartType[]) {
  const unique = [...new Set(types)];
  return Promise.all(unique.map((t) => loadChartPlugin(t).catch(() => undefined)));
}

/** 查看器/公开页：预加载仪表盘内全部图表插件，避免首屏动态 import 失败或长时间空白 */
export function preloadDashboardChartPlugins(charts: ChartItem[]) {
  const types = charts
    .map((c) => (c.chartType ?? c.config?.chartType) as ChartType | undefined)
    .filter((t): t is ChartType => !!t);
  return preloadChartPlugins(types);
}

/** 设计器 mount 时预加载常用图表插件（避免列表页拉 echarts）。 */
export const DESIGNER_PRELOAD_CHART_TYPES: ChartType[] = ['bar', 'line', 'table', 'kpi'];

export function preloadDesignerChartPlugins() {
  return preloadChartPlugins(DESIGNER_PRELOAD_CHART_TYPES);
}

export function listChartPlugins(): ChartPlugin[] {
  return [...pluginCache.values()];
}

export function getChartPlugin<T extends ChartType>(type: T): ChartPlugin<T> | undefined {
  return pluginCache.get(canonicalChartType(type)) as ChartPlugin<T> | undefined;
}

/** 图表类型展示名：柱/条按 barStyle.orientation 区分，与左侧组件面板一致 */
export function resolveChartTypeLabel(
  chartType: ChartType | string | undefined,
  config?: ChartConfig,
): string {
  if (!chartType) return '';
  const type = canonicalChartType(chartType);
  if (type === 'bar') {
    return config && isBarHorizontal({ ...config, chartType: 'bar' }) ? '条形图' : '柱状图';
  }
  return getChartPlugin(type)?.label ?? CHART_TYPE_LABELS[type] ?? type;
}

export function chartTypeOptions(config?: ChartConfig): { value: ChartType; label: string }[] {
  return (Object.keys(loaders) as ChartType[]).map((type) => ({
    value: type,
    label: resolveChartTypeLabel(type, type === 'bar' ? config : undefined),
  }));
}

export function defaultChartConfig<T extends ChartType>(type: T): ChartConfigFor<T> {
  const plugin = getChartPlugin(type);
  if (plugin) {
    return plugin.defaultConfig();
  }
  return { chartType: type } as ChartConfigFor<T>;
}

export function remapChartConfigForTypeChange(prev: ChartConfig | undefined, toType: ChartType): ChartConfig {
  return remapCore(prev, toType, {
    defaultConfig: defaultChartConfig,
    editorMeta: (type) => getChartPlugin(type)?.editor,
  }) as ChartConfig;
}
