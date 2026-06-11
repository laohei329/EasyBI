import type { EChartsOption } from 'echarts';
import type { FunnelChartConfig, ChartQueryResult } from '../../types/chart';
import { formatDimValue, resolveCategoryKey, resolveMeasureKey } from './chartDataHelpers';

export function buildFunnelOption(config: FunnelChartConfig, data: ChartQueryResult): EChartsOption {
  const dimKey = resolveCategoryKey(data, config);
  const measureKey = resolveMeasureKey(data, config.measures[0], 0);
  const items = data.rows
    .map((r) => ({
      name: formatDimValue(r[dimKey]),
      value: Number(r[measureKey] ?? 0),
    }))
    .sort((a, b) => b.value - a.value);

  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c}' },
    series: [
      {
        type: 'funnel',
        left: '10%',
        width: '80%',
        sort: 'descending',
        label: { show: true, position: 'inside' },
        data: items,
      },
    ],
  };
}
