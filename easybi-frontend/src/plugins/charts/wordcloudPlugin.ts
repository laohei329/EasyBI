import WordCloudChartView from './WordCloudChartView';
import type { ChartPlugin } from './types';

export const wordcloudPlugin: ChartPlugin<'wordcloud'> = {
  type: 'wordcloud',
  label: '词云',
  editor: {
    showDimensions: true,
    showMeasures: true,
    showChartStyle: true,
    showInteraction: true,
    showLinkage: true,
    showSeries: false,
  },
  defaultConfig: () => ({
    chartType: 'wordcloud',
    dimensions: [],
    measures: [{ field_name: '', aggregation: 'sum', alias: '' }],
  }),
  View: WordCloudChartView,
};
