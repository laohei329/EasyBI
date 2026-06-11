import { createEchartsPlugin } from './createEchartsPlugin';
import type { ChartPlugin } from './types';
import { buildFunnelOption } from './funnelOption';

export const funnelPlugin: ChartPlugin<'funnel'> = createEchartsPlugin('funnel', '漏斗图', buildFunnelOption);
