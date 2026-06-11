import { createEchartsPlugin } from './createEchartsPlugin';
import type { ChartPlugin } from './types';
import { buildAreaOption } from './areaOption';

export const areaPlugin: ChartPlugin<'area'> = createEchartsPlugin('area', '面积图', buildAreaOption, {
  showSeries: true,
});
