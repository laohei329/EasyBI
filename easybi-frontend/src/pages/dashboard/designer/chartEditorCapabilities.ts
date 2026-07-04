import { getChartPlugin } from '../../../plugins/charts/registry';
import { getChartTypeRequirement } from '../../../utils/chartTypeRequirements';
import type { ChartEditorMeta } from '../../../plugins/charts/types';
import { getChartFamily } from '../../../types/chart';
import type { ChartType } from '../../../types/chart';

export interface ChartEditorCapabilities {
  showDimensions: boolean;
  showMeasures: boolean;
  showSeries: boolean;
  showRows: boolean;
  showColumns: boolean;
  showChartStyle: boolean;
  showInteraction: boolean;
  showLinkage: boolean;
  showChartMarks: boolean;
  showFormatRules: boolean;
  showPivotTotals: boolean;
}

/** 字段槽位用 editor 元数据：插件未加载时回退 chartTypeRequirements */
export function resolveChartEditorMeta(chartType?: ChartType): ChartEditorMeta | undefined {
  if (!chartType) return undefined;
  const pluginMeta = getChartPlugin(chartType)?.editor;
  if (pluginMeta) return pluginMeta;
  const caps = resolveEditorCapabilities(chartType);
  return {
    showDimensions: caps.showDimensions,
    showMeasures: caps.showMeasures,
    showSeries: caps.showSeries,
    showRows: caps.showRows,
    showColumns: caps.showColumns,
  };
}

/** 从 chartTypeRequirements 契约 + 插件 editor 元数据解析 UI 能力 */
export function resolveEditorCapabilities(chartType?: ChartType): ChartEditorCapabilities {
  const req = getChartTypeRequirement(chartType);
  const meta: ChartEditorMeta | undefined = chartType ? getChartPlugin(chartType)?.editor : undefined;

  const dims = (req?.dimensions?.max ?? 0) > 0;
  const meas = (req?.measures?.max ?? 0) > 0;
  const series = (req?.series?.max ?? 0) > 0;
  const rows = (req?.rows?.max ?? 0) > 0;
  const cols = (req?.columns?.max ?? 0) > 0;

  const features = req?.features ?? {};
  const cartesian = chartType ? getChartFamily(chartType) === 'cartesian' : false;

  return {
    showDimensions: meta?.showDimensions ?? dims,
    showMeasures: meta?.showMeasures ?? meas,
    showSeries: meta?.showSeries ?? series,
    showRows: meta?.showRows ?? rows,
    showColumns: meta?.showColumns ?? cols,
    showChartStyle: features.chartStyle ?? meta?.showChartStyle ?? cartesian,
    showInteraction: !!(features.interaction ?? meta?.showInteraction),
    showLinkage: !!(features.linkage ?? meta?.showLinkage),
    showChartMarks: !!features.chartMarks,
    showFormatRules: !!features.formatRules,
    showPivotTotals: !!features.pivotTotals,
  };
}
