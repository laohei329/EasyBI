import type { EChartsOption } from 'echarts';
import type { CartesianChartConfig, ChartConfig, ChartConfigWithStyle, ChartStyleConfig } from '../types/chart';
import { asStyledChartConfig } from '../types/chart';
import { measureSeriesName, shouldShowCartesianLegend } from '../plugins/charts/chartDataHelpers';

/** 图例是否展示（与 ECharts 渲染、设计器开关共用） */
export function resolveLegendVisible(
  style: ChartStyleConfig | undefined,
  config?: Pick<CartesianChartConfig, 'series' | 'measures'>,
): boolean {
  if (style?.showLegend === false) return false;
  if (style?.showLegend === true || !!style?.legendPosition) return true;
  if (config) return shouldShowCartesianLegend(config);
  return false;
}

function legendLayout(pos: NonNullable<ChartStyleConfig['legendPosition']> = 'top') {
  const base: Record<string, unknown> = { show: true };
  switch (pos) {
    case 'bottom':
      return { ...base, top: undefined, bottom: 4, left: 'center', right: undefined, orient: 'horizontal' };
    case 'left':
      return {
        ...base,
        top: 'middle',
        bottom: undefined,
        left: 4,
        right: undefined,
        orient: 'vertical',
      };
    case 'right':
      return {
        ...base,
        top: 'middle',
        bottom: undefined,
        left: undefined,
        right: 4,
        orient: 'vertical',
      };
    case 'top':
    default:
      return { ...base, top: 4, bottom: undefined, left: 'center', right: undefined, orient: 'horizontal' };
  }
}

function gridInsetForLegend(pos: NonNullable<ChartStyleConfig['legendPosition']> = 'top') {
  switch (pos) {
    case 'bottom':
      return { bottom: 52 };
    case 'left':
      return { left: 88 };
    case 'right':
      return { right: 88 };
    case 'top':
    default:
      return { top: 48 };
  }
}

function asSeriesArray(option: EChartsOption): Record<string, unknown>[] {
  if (!option.series) return [];
  return (Array.isArray(option.series) ? option.series : [option.series]).filter(
    (s): s is Record<string, unknown> => !!s && typeof s === 'object',
  );
}

function ensureSeriesNames(option: EChartsOption, config: ChartConfigWithStyle) {
  const series = asSeriesArray(option);
  if (!series.length) return;
  option.series = series.map((s, i) => {
    if (s.type === 'pie') return s;
    if (s.name != null && String(s.name).length > 0) return s;
    const measure = config.measures[i] ?? config.measures[0];
    return { ...s, name: measureSeriesName(measure) };
  });
}

function ensurePieLegend(option: EChartsOption) {
  const pie = asSeriesArray(option).find((s) => s.type === 'pie');
  if (!pie || !Array.isArray(pie.data)) return;
  const names = pie.data
    .map((d) => (typeof d === 'object' && d && 'name' in d ? String((d as { name: unknown }).name) : ''))
    .filter((n) => n.length > 0);
  if (!names.length) return;
  const prev =
    option.legend && typeof option.legend === 'object' && !Array.isArray(option.legend)
      ? option.legend
      : {};
  option.legend = { ...prev, data: names };
}

function adjustPieCenter(option: EChartsOption, pos: NonNullable<ChartStyleConfig['legendPosition']>) {
  const pie = asSeriesArray(option).find((s) => s.type === 'pie');
  if (!pie) return;
  switch (pos) {
    case 'bottom':
      pie.center = ['50%', '42%'];
      break;
    case 'top':
      pie.center = ['50%', '56%'];
      break;
    case 'left':
      pie.center = ['58%', '50%'];
      break;
    case 'right':
      pie.center = ['42%', '50%'];
      break;
    default:
      break;
  }
}

/** 将 ChartConfig.style 合并进 ECharts option */
export function applyEchartsStyle(option: EChartsOption, config: ChartConfig): EChartsOption {
  const styled = asStyledChartConfig(config);
  if (!styled) return option;
  const style = styled.style;
  if (!style) return option;

  const next: EChartsOption = { ...option };

  if (style.colorPalette?.length) {
    next.color = style.colorPalette;
  }

  const legendVisible = resolveLegendVisible(style, styled);

  if (!legendVisible) {
    const prevLegend =
      next.legend && typeof next.legend === 'object' && !Array.isArray(next.legend)
        ? next.legend
        : {};
    next.legend = { ...prevLegend, show: false };
  } else {
    const pos = style.legendPosition ?? 'top';
    const prevLegend =
      next.legend && typeof next.legend === 'object' && !Array.isArray(next.legend)
        ? next.legend
        : {};
    next.legend = {
      ...prevLegend,
      ...(legendLayout(pos) as object),
    } as EChartsOption['legend'];

    const prevGrid =
      next.grid && typeof next.grid === 'object' && !Array.isArray(next.grid) ? next.grid : {};
    next.grid = {
      left: 48,
      right: 24,
      top: 36,
      bottom: 28,
      containLabel: true,
      ...prevGrid,
      ...gridInsetForLegend(pos),
    };

    ensureSeriesNames(next, styled);
    ensurePieLegend(next);
    adjustPieCenter(next, pos);
  }

  if (style.titleAlign) {
    const prev =
      next.title && typeof next.title === 'object' && !Array.isArray(next.title)
        ? next.title
        : {};
    next.title = {
      ...prev,
      left: style.titleAlign,
      show: prev.text != null && String(prev.text).length > 0 ? (prev.show ?? true) : prev.show,
    };
  }

  return next;
}

/** Ant Design Card 标题对齐（仪表盘网格 / 非 embedded 预览） */
export function cardHeaderStyle(titleAlign?: ChartStyleConfig['titleAlign']) {
  if (!titleAlign) return undefined;
  const justifyContent =
    titleAlign === 'center' ? 'center' : titleAlign === 'right' ? 'flex-end' : 'flex-start';
  return {
    header: {
      display: 'flex',
      justifyContent,
    },
  };
}
