import type { EChartsOption } from 'echarts';
import type {
  BarChartConfig,
  CartesianMarksConfig,
  ChartConfig,
  ChartQueryResult,
} from '../types/chart';
import { asCartesianConfig, isChartType } from '../types/chart';
import { getSeriesFormatRules } from './conditionFormat';
import { matchFormatRule } from './conditionFormat';

function asSeriesArray(option: EChartsOption): Record<string, unknown>[] {
  if (!option.series) return [];
  return (Array.isArray(option.series) ? option.series : [option.series]).filter(
    (s): s is Record<string, unknown> => !!s && typeof s === 'object',
  );
}

function isHorizontalBar(option: EChartsOption, config: BarChartConfig | ChartConfig): boolean {
  if (isChartType(config, 'bar') && config.barStyle?.orientation === 'horizontal') return true;
  if (isChartType(config, 'bar') && config.barStyle?.orientation === 'vertical') return false;
  const yAxis = option.yAxis;
  const axis = Array.isArray(yAxis) ? yAxis[0] : yAxis;
  return axis != null && typeof axis === 'object' && (axis as { type?: string }).type === 'category';
}

function applySeriesFormat(
  option: EChartsOption,
  config: CartesianMarksConfig,
  data: ChartQueryResult,
): EChartsOption {
  const rules = getSeriesFormatRules(config);
  if (!rules.length) return option;

  const measureCol = data.columns[data.columns.length - 1];
  const series = asSeriesArray(option);
  if (!series.length) return option;

  option.series = series.map((s, seriesIndex) => {
    if (s.type === 'pie' || s.type === 'heatmap' || s.type === 'map') return s;
    const seriesRules = rules.filter((r) => (r.measureIndex ?? 0) === seriesIndex);
    if (!seriesRules.length) return s;

    const rawData = s.data;
    if (!Array.isArray(rawData)) return s;

    const colored = rawData.map((item, i) => {
      let val: unknown = item;
      if (item && typeof item === 'object' && 'value' in item) {
        val = (item as { value: unknown }).value;
      } else if (data.rows[i]) {
        val = data.rows[i][measureCol];
      }
      const color = seriesRules.find((r) => matchFormatRule(val, r))?.color;
      if (!color) return item;
      if (item && typeof item === 'object') {
        return { ...(item as object), itemStyle: { color } };
      }
      return { value: item, itemStyle: { color } };
    });

    return { ...s, data: colored };
  });

  return option;
}

function applyMarkLines(option: EChartsOption, config: CartesianMarksConfig): EChartsOption {
  const lines = config.markLines;
  if (!lines?.length) return option;

  const horizontal = isHorizontalBar(option, config);
  const markLineData = lines.map((l) =>
    horizontal
      ? { xAxis: l.value, name: l.label, lineStyle: l.color ? { color: l.color } : undefined }
      : { yAxis: l.value, name: l.label, lineStyle: l.color ? { color: l.color } : undefined },
  );

  const series = asSeriesArray(option);
  if (!series.length) return option;

  option.series = series.map((s, i) =>
    i === 0
      ? {
          ...s,
          markLine: {
            symbol: 'none',
            label: { formatter: '{b}' },
            data: markLineData,
          },
        }
      : s,
  );

  return option;
}

/** 预警线 + 柱/条系列条件着色 */
export function applyChartMarks(
  option: EChartsOption,
  config: ChartConfig,
  data?: ChartQueryResult,
): EChartsOption {
  const cartesian = asCartesianConfig(config);
  if (!cartesian) return option;
  let next = { ...option };
  next = applyMarkLines(next, cartesian);
  if (data) {
    next = applySeriesFormat(next, cartesian, data);
  }
  return next;
}
