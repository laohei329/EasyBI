import { createEchartsPlugin } from './createEchartsPlugin';
import type { ChartPlugin } from './types';
import { buildScatterOption } from './scatterOption';

/** v1 模型见 scatterModel.ts */
export const scatterPlugin: ChartPlugin<'scatter'> = createEchartsPlugin(
  'scatter',
  '散点图',
  buildScatterOption,
  { showSeries: true },
);
