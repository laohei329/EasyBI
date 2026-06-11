import type { EChartsOption } from 'echarts';
import type { RadarChartConfig, ChartQueryResult } from '../../types/chart';
import { resolveCategoryKey, resolveMeasureKey } from './chartDataHelpers';

export function buildRadarOption(config: RadarChartConfig, data: ChartQueryResult): EChartsOption {
  const dimKey = resolveCategoryKey(data, config);
  const indicators = data.rows.map((r) => {
    const v = Number(r[resolveMeasureKey(data, config.measures[0], 0)] ?? 0);
    return { name: String(r[dimKey]), max: Math.max(v * 1.2, 1) };
  });
  const maxGlobal = Math.max(...indicators.map((i) => i.max), 1);
  const normalizedIndicators = indicators.map((i) => ({ ...i, max: maxGlobal }));

  const seriesData = config.measures.map((m, mi) => ({
    name: m.alias || m.field_name || `系列${mi + 1}`,
    value: data.rows.map((r) => Number(r[resolveMeasureKey(data, m, mi)] ?? 0)),
  }));

  return {
    tooltip: { trigger: 'item' },
    legend: config.measures.length > 1 ? { bottom: 0 } : undefined,
    radar: { indicator: normalizedIndicators },
    series: [{ type: 'radar', data: seriesData }],
  };
}
