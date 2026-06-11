import * as echarts from 'echarts';
import 'echarts-wordcloud';
import { useEffect, useRef } from 'react';
import { asWordcloudConfig } from '../../types/chart';
import { formatDimValue, measureSeriesName, resolveColumnKey, resolveMeasureKey } from './chartDataHelpers';
import { ChartViewShell, chartQueryExtra } from './chartViewShell';
import type { ChartViewProps } from './types';

export default function WordCloudChartView({
  chart,
  data,
  onSliceClick,
  embedded,
  showInlineTitle,
  showQueryMeta,
}: ChartViewProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current || !data?.rows?.length) return;
    const el = ref.current;
    const wordcloudConfig = asWordcloudConfig(chart.config);
    if (!wordcloudConfig) return;
    const dim = wordcloudConfig.dimensions[0];
    const measure = wordcloudConfig.measures[0];
    const dimCol = resolveColumnKey(data.columns, dim)!;
    const mCol = resolveMeasureKey(data, measure, 0) ?? data.columns[data.columns.length - 1];
    if (!dimCol || !mCol) return;

    const words = data.rows
      .map((row) => ({
        name: formatDimValue(row[dimCol]),
        value: Number(row[mCol]),
      }))
      .filter((w) => w.name && !Number.isNaN(w.value) && w.value > 0);

    const instance = echarts.init(el);
    let disposed = false;
    instance.setOption(
      {
        tooltip: { show: true },
        series: [
          {
            type: 'wordCloud',
            shape: 'circle',
            gridSize: 8,
            sizeRange: [14, 56],
            rotationRange: [-45, 45],
            textStyle: { fontFamily: 'sans-serif' },
            data: words,
          },
        ],
      },
      { notMerge: true },
    );

    const dimField = dim?.field_name;
    instance.on('click', (params: { name?: string }) => {
      if (!onSliceClick || !dimField || params.name == null) return;
      onSliceClick(dimField, String(params.name));
    });

    const resize = () => {
      if (disposed || el.clientWidth <= 0 || el.clientHeight <= 0) return;
      instance.resize();
    };
    resize();
    window.addEventListener('resize', resize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(el);

    return () => {
      disposed = true;
      instance.dispose();
      window.removeEventListener('resize', resize);
      ro?.disconnect();
    };
  }, [chart, data, onSliceClick]);

  return (
    <ChartViewShell
      title={chart.title}
      titleAlign={asWordcloudConfig(chart.config)?.style?.titleAlign ?? chart.config.style?.titleAlign}
      showInlineTitle={showInlineTitle}
      embedded={embedded}
      loading={!data}
      extra={chartQueryExtra(
        data,
        showQueryMeta,
        measureSeriesName(asWordcloudConfig(chart.config)?.measures[0]),
      )}
    >
      <div
        ref={ref}
        style={{ width: '100%', height: embedded ? '100%' : 280, minHeight: embedded ? 180 : 220 }}
      />
    </ChartViewShell>
  );
}
