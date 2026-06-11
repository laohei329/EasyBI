import type { EChartsOption } from 'echarts';
import { createEchartsPlugin } from './createEchartsPlugin';
import type { ChartPlugin } from './types';
import { resolveLegendVisible } from '../../utils/chartStyle';
import {
  buildCartesianChartData,
  cartesianCategoryAxisName,
  cartesianValueAxisName,
} from './chartDataHelpers';
import type { BarChartConfig, ChartQueryResult } from '../../types/chart';
import { isBarHorizontal } from '../../utils/configMigrationCore';

function buildBarOption(config: BarChartConfig, data: ChartQueryResult): EChartsOption {
  const horizontal = isBarHorizontal(config);
  const { categories, series } = buildCartesianChartData(config, data, { seriesType: 'bar' });
  const barSeries = series.map((s) => ({ ...s, type: 'bar' as const }));

  const categoryName = cartesianCategoryAxisName(config);
  const valueName = cartesianValueAxisName(config);

  if (horizontal) {
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: resolveLegendVisible(config.style, config) ? { show: true } : { show: false },
      grid: { left: 80, right: 24, top: 36, bottom: 28, containLabel: true },
      xAxis: { type: 'value', name: valueName },
      yAxis: { type: 'category', data: categories, inverse: true, name: categoryName },
      series: barSeries,
    } as EChartsOption;
  }

  return {
    tooltip: { trigger: 'axis' },
    legend: resolveLegendVisible(config.style, config) ? { show: true } : { show: false },
    xAxis: { type: 'category', data: categories, name: categoryName },
    yAxis: { type: 'value', name: valueName },
    series: barSeries,
  } as EChartsOption;
}

export const barPlugin: ChartPlugin<'bar'> = createEchartsPlugin('bar', '柱状图', buildBarOption, { showSeries: true });
