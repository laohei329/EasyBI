import type { EChartsOption } from 'echarts';
import { createElement } from 'react';
import EChartsChartView from './EChartsChartView';
import type { ChartPlugin } from './types';
import type { ChartConfigFor, ChartQueryResult, ChartType } from '../../types/chart';
import { applyEchartsStyle } from '../../utils/chartStyle';
import { applyChartMarks } from '../../utils/chartMarks';

export interface EchartsPluginOptions {
  /** 是否展示「系列/图例」维度槽位 */
  showSeries?: boolean;
}

export function createEchartsPlugin<T extends ChartType>(
  type: T,
  label: string,
  buildOption: (config: ChartConfigFor<T>, data: ChartQueryResult) => EChartsOption,
  options?: EchartsPluginOptions,
): ChartPlugin<T> {
  const plugin: ChartPlugin<T> = {
    type,
    label,
    editor: {
      showDimensions: true,
      showMeasures: true,
      showChartStyle: true,
      showInteraction: true,
      showLinkage: true,
      showSeries: options?.showSeries ?? false,
    },
    defaultConfig: () =>
      ({
        chartType: type,
        dimensions: [],
        series: [],
        measures: [],
      }) as unknown as ChartConfigFor<T>,
    buildOption: (config, data) =>
      applyChartMarks(
        applyEchartsStyle(buildOption(config as ChartConfigFor<T>, data), config),
        config,
        data,
      ),
    View: (props) => createElement(EChartsChartView, { ...props, plugin }),
  };
  return plugin;
}
