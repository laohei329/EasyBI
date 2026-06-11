import type { EChartsOption } from 'echarts';
import type { PieChartConfig, ChartQueryResult } from '../../types/chart';
import { formatDimValue, resolveCategoryKey, resolveMeasureKey } from './chartDataHelpers';

export function buildPieOption(config: PieChartConfig, data: ChartQueryResult): EChartsOption {
  const dimKey = resolveCategoryKey(data, config);
  const measureKey = resolveMeasureKey(data, config.measures[0], 0);
  const isRing = config.pieStyle?.variant === 'ring';
  return {
    tooltip: { trigger: 'item' },
    series: [
      {
        type: 'pie',
        radius: isRing ? ['42%', '58%'] : '58%',
        center: ['50%', '50%'],
        data: data.rows.map((r) => ({
          name: formatDimValue(r[dimKey]),
          value: Number(r[measureKey] ?? 0),
        })),
      },
    ],
  };
}
