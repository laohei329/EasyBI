import { createEchartsPlugin } from './createEchartsPlugin';
import type { ChartPlugin } from './types';
import { buildLineOption } from './lineOption';

export const linePlugin: ChartPlugin<'line'> = createEchartsPlugin('line', '折线图', buildLineOption, {
  showSeries: true,
});
