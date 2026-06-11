import type { EChartsOption } from 'echarts';
import type { AreaChartConfig, ChartQueryResult } from '../../types/chart';
import { resolveLegendVisible } from '../../utils/chartStyle';
import {
  buildCartesianChartData,
  cartesianCategoryAxisName,
  cartesianValueAxisName,
} from './chartDataHelpers';

export function buildAreaOption(config: AreaChartConfig, data: ChartQueryResult): EChartsOption {
  const { categories, series } = buildCartesianChartData(config, data, { seriesType: 'line' });
  return {
    tooltip: { trigger: 'axis' },
    legend: resolveLegendVisible(config.style, config) ? { show: true } : { show: false },
    xAxis: { type: 'category', data: categories, name: cartesianCategoryAxisName(config) },
    yAxis: { type: 'value', name: cartesianValueAxisName(config) },
    series: series.map((s) => ({
      ...s,
      type: 'line' as const,
      smooth: true,
      areaStyle: {},
    })),
  };
}
