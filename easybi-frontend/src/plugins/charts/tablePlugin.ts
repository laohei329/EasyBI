import TableChartView from './TableChartView';
import type { ChartPlugin } from './types';

export const tablePlugin: ChartPlugin<'table'> = {
  type: 'table',
  label: '表格',
  /** 无度量=明细列；有度量=分组汇总（合并原分组表） */
  editor: {
    showDimensions: true,
    showMeasures: true,
    showChartStyle: false,
    showInteraction: true,
    showLinkage: true,
  },
  defaultConfig: () => ({
    chartType: 'table',
    dimensions: [],
    measures: [],
  }),
  View: TableChartView,
};
