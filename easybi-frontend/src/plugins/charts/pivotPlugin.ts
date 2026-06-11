import { lazy } from 'react';
import type { ChartPlugin } from './types';

const PivotChartView = lazy(() => import('./PivotChartView'));

export const pivotPlugin: ChartPlugin<'pivot'> = {
  type: 'pivot',
  label: '交叉表',
  editor: {
    showDimensions: false,
    showMeasures: true,
    showRows: true,
    showColumns: true,
    showChartStyle: false,
    showInteraction: false,
    showLinkage: false,
  },
  defaultConfig: () => ({
    chartType: 'pivot',
    rows: [],
    columns: [],
    measures: [],
    dimensions: [],
    pivotTotals: {
      rowSubTotal: true,
      rowGrandTotal: true,
      colSubTotal: true,
      colGrandTotal: true,
    },
  }),
  View: PivotChartView,
};
