import type { EChartsOption } from 'echarts';
import { createElement } from 'react';
import EChartsChartView from './EChartsChartView';
import type { ChartPlugin } from './types';
import type { ChartQueryResult, ComboChartConfig, ComboSeriesBinding, ChartType } from '../../types/chart';
import { applyEchartsStyle } from '../../utils/chartStyle';
import { applyChartMarks } from '../../utils/chartMarks';
import {
  buildCartesianSeries,
  cartesianCategoryAxisName,
  formatDimValue,
  hasSeriesDimension,
  measureSeriesName,
  resolveCategoryKey,
  resolveMeasureKey,
} from './chartDataHelpers';

function defaultComboBindings(measureCount: number): ComboSeriesBinding[] {
  if (measureCount >= 2) {
    return [
      { measureIndex: 0, seriesType: 'bar', yAxisIndex: 0 },
      { measureIndex: 1, seriesType: 'line', yAxisIndex: 1 },
    ];
  }
  return [{ measureIndex: 0, seriesType: 'bar', yAxisIndex: 0 }];
}

function buildComboOption(config: ComboChartConfig, data: ChartQueryResult): EChartsOption {
  const bindings = config.comboSeries?.length
    ? config.comboSeries
    : defaultComboBindings(config.measures.length);

  const yAxes = bindings.some((b) => b.yAxisIndex === 1)
    ? [{ type: 'value' as const, name: '左轴' }, { type: 'value' as const, name: '右轴' }]
    : [{ type: 'value' as const }];

  if (hasSeriesDimension(config)) {
    const { categories } = buildCartesianSeries(config, data, {
      measureIndex: bindings[0]?.measureIndex ?? 0,
      seriesType: bindings[0]?.seriesType ?? 'bar',
    });
    const echartsSeries = bindings.flatMap((b) => {
      const m = config.measures[b.measureIndex];
      if (!m) return [];
      const { series: pivoted } = buildCartesianSeries(config, data, {
        measureIndex: b.measureIndex,
        seriesType: b.seriesType,
      });
      const measureLabel = measureSeriesName(m);
      return pivoted.map((s) => ({
        name: pivoted.length > 1 ? `${s.name} · ${measureLabel}` : measureLabel,
        type: b.seriesType,
        yAxisIndex: b.yAxisIndex ?? 0,
        data: s.data,
      }));
    });
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0, show: true },
      xAxis: { type: 'category', data: categories, name: cartesianCategoryAxisName(config) },
      yAxis: yAxes,
      series: echartsSeries,
    };
  }

  const dimKey = resolveCategoryKey(data, config);
  const categories = data.rows.map((r) => formatDimValue(r[dimKey]));
  const series = bindings
    .map((b) => {
      const m = config.measures[b.measureIndex];
      if (!m) return null;
      const key = resolveMeasureKey(data, m, b.measureIndex);
      return {
        name: m.alias || m.field_name,
        type: b.seriesType,
        yAxisIndex: b.yAxisIndex ?? 0,
        data: data.rows.map((r) => Number(r[key] ?? 0)),
      };
    })
    .filter(Boolean);

  return {
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    xAxis: { type: 'category', data: categories, name: cartesianCategoryAxisName(config) },
    yAxis: yAxes,
    series,
  } as EChartsOption;
}

export const comboPlugin: ChartPlugin<'combo'> = {
  type: 'combo',
  label: '组合图',
  editor: {
    showDimensions: true,
    showMeasures: true,
    showSeries: true,
    showChartStyle: true,
    showInteraction: true,
    showLinkage: true,
  },
  defaultConfig: () => ({
    chartType: 'combo',
    dimensions: [],
    series: [],
    measures: [],
    comboSeries: defaultComboBindings(2),
  }),
  buildOption: (config, data) =>
    applyChartMarks(
      applyEchartsStyle(buildComboOption(config as ComboChartConfig, data), config),
      config,
      data,
    ),
  View: (props) => createElement(EChartsChartView, { ...props, plugin: comboPlugin }),
};
