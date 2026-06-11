import { createEchartsPlugin } from './createEchartsPlugin';
import type { ChartPlugin } from './types';
import { buildRadarOption } from './radarOption';

export const radarPlugin: ChartPlugin<'radar'> = createEchartsPlugin('radar', '雷达图', buildRadarOption);
