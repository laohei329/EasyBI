import type { EChartsOption } from 'echarts';
import type { ScatterChartConfig, ChartQueryResult } from '../../types/chart';
import { resolveLegendVisible } from '../../utils/chartStyle';
import {
  buildCartesianChartData,
  cartesianCategoryAxisName,
  cartesianValueAxisName,
} from './chartDataHelpers';

/**
 * 散点图（v1）：分类 X 轴 + Y 轴度量，见 scatterModel.ts。
 * 多度量/系列维度与柱/线图共用 buildCartesianChartData。
 */
export function buildScatterOption(config: ScatterChartConfig, data: ChartQueryResult): EChartsOption {
  const { categories, series } = buildCartesianChartData(config, data, { seriesType: 'scatter' });
  return {
    tooltip: { trigger: 'item' },
    legend: resolveLegendVisible(config.style, config) ? { show: true } : { show: false },
    xAxis: {
      type: 'category',
      data: categories,
      splitLine: { show: false },
      name: cartesianCategoryAxisName(config),
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { type: 'dashed' } },
      name: cartesianValueAxisName(config),
    },
    series: series.map((s) => ({
      name: s.name,
      type: 'scatter' as const,
      symbolSize: 14,
      data: s.data.map((v, i) => [i, v]),
    })),
  };
}
