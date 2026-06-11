import type { EChartsOption } from 'echarts';
import { createEchartsPlugin } from './createEchartsPlugin';
import type { ChartPlugin } from './types';
import {
  bindingDisplayLabel,
  formatDimValue,
  measureSeriesName,
  resolveColumnKey,
  resolveMeasureKey,
} from './chartDataHelpers';
import type { ChartQueryResult, HeatmapChartConfig } from '../../types/chart';

function buildHeatmapData(config: HeatmapChartConfig, data: ChartQueryResult) {
  const xDim = config.dimensions?.[0];
  const yDim = config.series?.[0];
  const measure = config.measures?.[0];
  if (!xDim?.field_name || !yDim?.field_name || !measure) {
    return { xCats: [] as string[], yCats: [] as string[], points: [] as [number, number, number][], measureLabel: '' };
  }

  const xCol = resolveColumnKey(data.columns, xDim)!;
  const yCol = resolveColumnKey(data.columns, yDim)!;
  const mCol = resolveMeasureKey(data, measure, 0) ?? data.columns[data.columns.length - 1];

  const xSet = new Set<string>();
  const ySet = new Set<string>();
  const map = new Map<string, number>();

  for (const row of data.rows) {
    const x = formatDimValue(row[xCol]);
    const y = formatDimValue(row[yCol]);
    const v = Number(row[mCol]);
    if (!x || !y || Number.isNaN(v)) continue;
    xSet.add(x);
    ySet.add(y);
    map.set(`${x}\0${y}`, v);
  }

  const xCats = [...xSet];
  const yCats = [...ySet];
  const points: [number, number, number][] = [];
  yCats.forEach((y, yi) => {
    xCats.forEach((x, xi) => {
      const v = map.get(`${x}\0${y}`) ?? 0;
      points.push([xi, yi, v]);
    });
  });

  return { xCats, yCats, points, measureLabel: measureSeriesName(measure) };
}

export const heatmapPlugin: ChartPlugin<'heatmap'> = createEchartsPlugin(
  'heatmap',
  '热力图',
  (config, data) => {
    const xDim = config.dimensions?.[0];
    const yDim = config.series?.[0];
    const { xCats, yCats, points, measureLabel } = buildHeatmapData(config, data);
    const maxVal = points.length ? Math.max(...points.map((p) => p[2])) : 100;
    return {
      tooltip: {
        position: 'top',
        formatter: (p: { value?: number[] }) => {
          const v = p.value;
          if (!v) return '';
          return `${yCats[v[1]]} × ${xCats[v[0]]}<br/>${measureLabel}: ${v[2]}`;
        },
      },
      grid: { left: 80, top: 40, right: 60, bottom: 60 },
      xAxis: {
        type: 'category',
        data: xCats,
        splitArea: { show: true },
        name: bindingDisplayLabel(xDim),
      },
      yAxis: {
        type: 'category',
        data: yCats,
        splitArea: { show: true },
        name: bindingDisplayLabel(yDim),
      },
      visualMap: {
        min: 0,
        max: maxVal,
        calculable: true,
        orient: 'vertical',
        right: 8,
        top: 'center',
      },
      series: [
        {
          type: 'heatmap',
          data: points,
          label: { show: false },
          emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.3)' } },
        },
      ],
    } as EChartsOption;
  },
  { showSeries: true },
);
