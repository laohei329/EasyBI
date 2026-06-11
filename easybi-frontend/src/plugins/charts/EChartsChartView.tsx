import * as echarts from 'echarts';
import { useEffect, useRef } from 'react';
import { ChartViewShell, chartQueryExtra } from './chartViewShell';
import type { ChartViewProps } from './types';

interface Props extends ChartViewProps {
  plugin: {
    buildOption?: (config: import('../../types/chart').ChartConfig, data: import('../../types/chart').ChartQueryResult) => import('echarts').EChartsOption;
  };
}

function resolveCategoryFromClick(
  instance: echarts.ECharts,
  params: { seriesType?: string; dataIndex?: number; name?: string },
): string | null {
  if (params.seriesType === 'scatter' && params.dataIndex != null) {
    const raw = instance.getOption().xAxis;
    const axis = Array.isArray(raw) ? raw[0] : raw;
    const categories = axis && typeof axis === 'object' ? (axis as { data?: unknown[] }).data : undefined;
    if (Array.isArray(categories)) {
      const value = categories[params.dataIndex];
      if (value != null && String(value) !== '') return String(value);
    }
  }
  if (params.name != null && String(params.name) !== '') return String(params.name);
  return null;
}

export default function EChartsChartView({
  chart,
  data,
  plugin,
  onSliceClick,
  embedded,
  showInlineTitle,
  showQueryMeta,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current || !data || !plugin.buildOption) return;
    const el = ref.current;
    let disposed = false;
    const instance = echarts.init(el);
    instance.setOption(plugin.buildOption!(chart.config, data), { notMerge: true });
    const dimField =
      chart.config.dimensions?.[0]?.field_name ??
      chart.config.drillDown?.levels?.[0]?.field_name;
    const onClick = (params: { seriesType?: string; dataIndex?: number; name?: string }) => {
      if (!onSliceClick || !dimField) return;
      const sliceValue = resolveCategoryFromClick(instance, params);
      if (sliceValue) onSliceClick(dimField, sliceValue);
    };
    instance.on('click', onClick);
    const resize = () => {
      if (disposed || el.clientWidth <= 0 || el.clientHeight <= 0) return;
      instance.resize();
    };
    resize();
    requestAnimationFrame(resize);
    window.addEventListener('resize', resize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(el);
    return () => {
      disposed = true;
      instance.off('click', onClick);
      window.removeEventListener('resize', resize);
      ro?.disconnect();
      instance.dispose();
    };
  }, [chart, chart.config.style, data, plugin, onSliceClick, embedded, showInlineTitle]);

  return (
    <ChartViewShell
      title={chart.title}
      titleAlign={chart.config.style?.titleAlign}
      showInlineTitle={showInlineTitle}
      embedded={embedded}
      loading={!data}
      extra={chartQueryExtra(data, showQueryMeta)}
    >
      <div
        ref={ref}
        style={{
          width: '100%',
          height: embedded ? '100%' : 240,
          minHeight: embedded ? 0 : 160,
        }}
      />
    </ChartViewShell>
  );
}
