import type { ChartConfig, ChartConfigFor, ChartType } from '../../types/chart';
import type { ChartEditorMeta } from './types';

export interface ChartRemapDeps {
  defaultConfig: <T extends ChartType>(type: T) => ChartConfigFor<T>;
  editorMeta: (type: ChartType) => ChartEditorMeta | undefined;
}

/** 切换图表类型时保留已有维度/度量映射，避免预览查询 field_name 为空。 */
export function remapChartConfigForTypeChange<T extends ChartType>(
  prev: ChartConfig | undefined,
  toType: T,
  deps: ChartRemapDeps,
): ChartConfigFor<T> {
  const next: ChartConfig = { ...deps.defaultConfig(toType) } as ChartConfig;
  if (!prev) {
    return next as ChartConfigFor<T>;
  }
  const editor = deps.editorMeta(toType);
  if (!editor) {
    return next as ChartConfigFor<T>;
  }

  const dims = (prev.dimensions ?? []).filter((d) => (d.field_name ?? '').trim());
  const seriesDims = (prev.series ?? []).filter((d) => (d.field_name ?? '').trim());
  const measures = (prev.measures ?? []).filter((m) => (m.field_name ?? '').trim());
  const pivotRows = (prev.rows ?? []).filter((d) => (d.field_name ?? '').trim());
  const pivotCols = (prev.columns ?? []).filter((d) => (d.field_name ?? '').trim());
  const effectiveDims =
    prev.chartType === 'pivot' && pivotRows.length + pivotCols.length > 0
      ? [...pivotRows, ...pivotCols]
      : dims;

  if (toType === 'table') {
    next.dimensions = effectiveDims.map((d) => ({ ...d }));
    next.measures = measures.map((m) => ({
      field_name: m.field_name,
      aggregation: m.aggregation ?? 'sum',
      alias: m.alias ?? m.field_name,
    }));
  }

  if (toType === 'pivot') {
    const rows = (prev.rows ?? effectiveDims).filter((d) => (d.field_name ?? '').trim());
    const cols = (prev.columns ?? []).filter((d) => (d.field_name ?? '').trim());
    if (rows.length > 0) next.rows = rows.map((d) => ({ ...d }));
    if (cols.length > 0) next.columns = cols.map((d) => ({ ...d }));
    else if (dims.length >= 2) {
      next.rows = [{ ...dims[0] }];
      next.columns = [{ ...dims[1] }];
    } else if (dims.length === 1) {
      next.rows = [{ ...dims[0] }];
    }
  } else if (editor.showDimensions && effectiveDims.length > 0) {
    if (editor.showSeries && effectiveDims.length >= 2 && seriesDims.length === 0) {
      next.dimensions = [{ ...effectiveDims[0] }];
      next.series = [{ ...effectiveDims[1] }];
    } else {
      next.dimensions = effectiveDims.map((d) => ({ ...d }));
    }
  }
  if (editor.showSeries && seriesDims.length > 0) {
    next.series = seriesDims.map((d) => ({ ...d }));
  }
  if (editor.showMeasures && measures.length > 0) {
    next.measures = measures.map((m) => ({
      field_name: m.field_name,
      aggregation: m.aggregation ?? 'sum',
      alias: m.alias ?? m.field_name,
    }));
  }

  if (toType === 'gauge' || toType === 'progress') {
    next.dimensions = [];
    if (measures.length > 0) {
      next.measures = measures.slice(0, 1).map((m) => ({
        field_name: m.field_name,
        aggregation: m.aggregation ?? 'sum',
        alias: m.alias ?? m.field_name,
      }));
    }
  }

  if (toType === 'combo') {
    const n = next.measures?.length ?? 0;
    next.comboSeries =
      n >= 2
        ? [
            { measureIndex: 0, seriesType: 'bar', yAxisIndex: 0 },
            { measureIndex: 1, seriesType: 'line', yAxisIndex: 1 },
          ]
        : [{ measureIndex: 0, seriesType: 'bar', yAxisIndex: 0 }];
  }

  next.chartType = toType;
  if (toType === 'bar' && prev.barStyle?.orientation === 'horizontal') {
    next.barStyle = { ...prev.barStyle, orientation: prev.barStyle?.orientation ?? 'horizontal' };
  }
  if (prev.formatRules?.length) next.formatRules = [...prev.formatRules];
  if (prev.markLines?.length) next.markLines = [...prev.markLines];
  if (prev.style) next.style = { ...prev.style };
  if (prev.kpiCompare) next.kpiCompare = { ...prev.kpiCompare };
  if (prev.tableSort?.field) next.tableSort = { ...prev.tableSort };
  if (prev.pivotTotals) next.pivotTotals = { ...prev.pivotTotals };
  return next as ChartConfigFor<T>;
}
