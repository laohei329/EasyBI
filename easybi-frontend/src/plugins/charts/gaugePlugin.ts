import { createElement } from 'react';
import type { EChartsOption } from 'echarts';
import EChartsChartView from './EChartsChartView';
import type { ChartPlugin } from './types';
import type { ChartQueryResult, ChartType, ChartConfig, GaugeChartConfig } from '../../types/chart';
import { applyEchartsStyle } from '../../utils/chartStyle';

function readValue(data: ChartQueryResult): number {
  const col = data.columns[0];
  const raw = data.rows[0]?.[col] ?? data.rows[0]?.value ?? 0;
  return Number(raw);
}

function buildGaugeOption(config: GaugeChartConfig, data: ChartQueryResult): EChartsOption {
  const g = config.gauge ?? {};
  const min = g.min ?? 0;
  const value = readValue(data);
  const max = g.max ?? Math.max(value * 1.2, 100);
  const unit = g.unit ?? '';

  return {
    series: [
      {
        type: 'gauge',
        min,
        max,
        progress: { show: true, width: 12 },
        axisLine: { lineStyle: { width: 12 } },
        detail: {
          valueAnimation: true,
          formatter: unit ? `{value}${unit}` : '{value}',
          fontSize: 18,
        },
        data: [{ value }],
      },
    ],
  };
}

export const gaugePlugin: ChartPlugin<'gauge'> = {
  type: 'gauge',
  label: '仪表盘图',
  editor: {
    showDimensions: false,
    showMeasures: true,
    showChartStyle: false,
    showInteraction: false,
    showLinkage: false,
  },
  defaultConfig: () => ({
    chartType: 'gauge',
    dimensions: [],
    measures: [{ field_name: '', aggregation: 'sum', alias: '' }],
    gauge: { min: 0, max: 100, unit: '' },
  }),
  buildOption: (config, data) =>
    applyEchartsStyle(buildGaugeOption(config as GaugeChartConfig, data), config as GaugeChartConfig),
  View: (props) => createElement(EChartsChartView, { ...props, plugin: gaugePlugin }),
};
