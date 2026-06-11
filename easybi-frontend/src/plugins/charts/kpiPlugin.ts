import KpiChartView from './KpiChartView';
import type { ChartPlugin } from './types';

export const kpiPlugin: ChartPlugin<'kpi'> = {
  type: 'kpi',
  label: '指标卡',
  editor: {
    showDimensions: false,
    showMeasures: true,
    showChartStyle: false,
    showInteraction: false,
    showLinkage: false,
  },
  defaultConfig: () => ({
    chartType: 'kpi',
    dimensions: [],
    measures: [{ field_name: '', aggregation: 'sum', alias: '' }],
  }),
  View: KpiChartView,
};
