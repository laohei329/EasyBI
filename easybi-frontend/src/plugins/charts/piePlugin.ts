import { createEchartsPlugin } from './createEchartsPlugin';
import type { ChartPlugin } from './types';
import { buildPieOption } from './pieOption';

export const piePlugin: ChartPlugin<'pie'> = createEchartsPlugin('pie', '饼图', buildPieOption);
