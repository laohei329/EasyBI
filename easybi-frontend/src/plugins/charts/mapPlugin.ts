import MapChartView from './MapChartView';
import type { ChartPlugin } from './types';

export const mapPlugin: ChartPlugin<'map'> = {
  type: 'map',
  label: '地图',
  editor: {
    showDimensions: true,
    showMeasures: true,
    showChartStyle: true,
    showInteraction: true,
    showLinkage: true,
    showSeries: false,
  },
  defaultConfig: () => ({
    chartType: 'map',
    dimensions: [],
    measures: [{ field_name: '', aggregation: 'sum', alias: '' }],
  }),
  View: MapChartView,
};
