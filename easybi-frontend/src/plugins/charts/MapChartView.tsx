import * as echarts from 'echarts';
import { Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { asMapConfig } from '../../types/chart';
import { formatDimValue } from './chartDataHelpers';
import { ensureChinaMapRegistered, macroRegionCoord, toProvinceMapName } from '../../utils/mapGeo';
import { ChartViewShell, chartQueryExtra } from './chartViewShell';
import type { ChartViewProps } from './types';

function resolveDimCol(columns: string[], dimField?: string, displayName?: string): string | null {
  if (!dimField) return columns[0] ?? null;
  if (columns.includes(dimField)) return dimField;
  if (displayName && columns.includes(displayName)) return displayName;
  return columns.find((c) => c === dimField || c === displayName) ?? columns[0] ?? null;
}

function resolveMeasureCol(columns: string[], alias?: string, fieldName?: string): string | null {
  if (alias && columns.includes(alias)) return alias;
  if (fieldName && columns.includes(fieldName)) return fieldName;
  return columns.find((c) => c !== columns[0]) ?? columns[columns.length - 1] ?? null;
}

export default function MapChartView({
  chart,
  data,
  onSliceClick,
  embedded,
  showInlineTitle,
  showQueryMeta,
}: ChartViewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!ref.current || !data?.rows?.length) return;
    let disposed = false;
    let cleanup: (() => void) | undefined;
    const el = ref.current;

    const mapConfig = asMapConfig(chart.config);
    if (!mapConfig) return;
    const dim = mapConfig.dimensions[0];
    const measure = mapConfig.measures[0];
    const dimCol = resolveDimCol(data.columns, dim?.field_name, dim?.display_name);
    const measureCol = resolveMeasureCol(data.columns, measure?.alias, measure?.field_name);
    if (!dimCol || !measureCol) return;

    const choropleth: { name: string; value: number }[] = [];
    const bubbles: { name: string; value: [number, number, number] }[] = [];

    for (const row of data.rows) {
      const rawName = formatDimValue(row[dimCol]);
      const num = Number(row[measureCol]);
      if (!rawName || Number.isNaN(num)) continue;
      const province = toProvinceMapName(rawName);
      if (province) {
        choropleth.push({ name: province, value: num });
      } else {
        const coord = macroRegionCoord(rawName);
        if (coord) {
          bubbles.push({ name: rawName, value: [...coord, num] });
        }
      }
    }

    ensureChinaMapRegistered((name, geoJson, ...rest) => {
      echarts.registerMap(name, geoJson as never, ...(rest as never[]));
    })
      .then(() => {
        if (disposed || !el) return;
        const instance = echarts.init(el);
        const values = [...choropleth.map((d) => d.value), ...bubbles.map((d) => d.value[2])];
        const maxVal = values.length ? Math.max(...values) : 100;

        instance.setOption(
          {
            tooltip: { trigger: 'item' },
            visualMap: {
              min: 0,
              max: maxVal,
              left: 'left',
              bottom: 8,
              text: ['高', '低'],
              calculable: true,
              inRange: { color: ['#e0f3ff', '#006edd'] },
            },
            geo: {
              map: 'china',
              roam: true,
              label: { show: false },
              itemStyle: { areaColor: '#f3f3f3', borderColor: '#bbb' },
              emphasis: { label: { show: true }, itemStyle: { areaColor: '#ffd666' } },
            },
            series: [
              ...(choropleth.length
                ? [
                    {
                      type: 'map' as const,
                      map: 'china',
                      geoIndex: 0,
                      data: choropleth,
                    },
                  ]
                : []),
              ...(bubbles.length
                ? [
                    {
                      type: 'effectScatter' as const,
                      coordinateSystem: 'geo',
                      data: bubbles,
                      symbolSize: (val: number[]) => Math.max(8, Math.sqrt(val[2] ?? 0) / 8),
                      label: { show: true, formatter: '{b}', position: 'right' },
                    },
                  ]
                : []),
            ],
          },
          { notMerge: true },
        );

        const dimField = dim?.field_name;
        const onClick = (params: { name?: string }) => {
          if (!onSliceClick || !dimField || params.name == null) return;
          onSliceClick(dimField, String(params.name));
        };
        instance.on('click', onClick);

        const resize = () => {
          if (el.clientWidth > 0 && el.clientHeight > 0) instance.resize();
        };
        resize();
        window.addEventListener('resize', resize);
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
        ro?.observe(el);

        cleanup = () => {
          instance.off('click', onClick);
          window.removeEventListener('resize', resize);
          ro?.disconnect();
          instance.dispose();
        };
      })
      .catch((err: Error) => setMapError(err.message ?? '地图加载失败'));

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [chart, data, onSliceClick]);

  return (
    <ChartViewShell
      title={chart.title}
      titleAlign={asMapConfig(chart.config)?.style?.titleAlign ?? chart.config.style?.titleAlign}
      showInlineTitle={showInlineTitle}
      embedded={embedded}
      loading={!data}
      extra={chartQueryExtra(data, showQueryMeta)}
    >
      {mapError ? (
        <Typography.Text type="danger" style={{ fontSize: 12 }}>
          {mapError}
        </Typography.Text>
      ) : null}
      <div
        ref={ref}
        style={{
          width: '100%',
          height: embedded ? '100%' : 320,
          minHeight: embedded ? 200 : 240,
        }}
      />
    </ChartViewShell>
  );
}
