import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, type ComponentProps } from 'react';
import { Spin, Typography } from 'antd';
import type { SpreadSheet } from '@antv/s2';
import { asPivotConfig } from '../../types/chart';
import { fitPivotSheetHeight } from '../../utils/fitPivotSheetHeight';
import { toS2PivotDataCfg } from '../../utils/s2PivotData';
import { ChartViewShell, chartQueryExtra } from './chartViewShell';
import type { ChartViewProps } from './types';

/** S2 与样式仅在渲染透视表时按需加载（独立 chunk）。 */
const LazyPivotSheet = lazy(async () => {
  await import('@antv/s2/dist/s2.min.css');
  const { SheetComponent } = await import('@antv/s2-react');
  return { default: SheetComponent };
});

export default function PivotChartView({ chart, data, embedded, showInlineTitle, showQueryMeta }: ChartViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const s2Ref = useRef<SpreadSheet>();
  const pivotConfig = asPivotConfig(chart.config);
  const totalsCfg = pivotConfig?.pivotTotals;

  const dataCfg = useMemo(
    () => (data && pivotConfig ? toS2PivotDataCfg(pivotConfig, data) : null),
    [pivotConfig, data],
  );

  const sheetOptions = useMemo(() => {
    const rowSub = totalsCfg?.rowSubTotal !== false;
    const rowGrand = totalsCfg?.rowGrandTotal !== false;
    const colSub = totalsCfg?.colSubTotal !== false;
    const colGrand = totalsCfg?.colGrandTotal !== false;
    const rowField = dataCfg?.fields?.rows?.[0];

    return {
      showDefaultHeaderActionIcon: false,
      headerActionIcons: [],
      tooltip: {
        enable: true,
        operation: { sort: false },
      },
      interaction: {
        hoverHighlight: true,
        selectedCellsSpotlight: true,
      },
      totals: {
        row: {
          showGrandTotals: rowGrand,
          showSubTotals: rowSub,
          reverseLayout: false,
          ...(rowField ? { subTotalsDimensions: [rowField] } : {}),
          calcTotals: {
            aggregation: 'SUM',
          },
        },
        col: {
          showGrandTotals: colGrand,
          showSubTotals: colSub,
          calcTotals: {
            aggregation: 'SUM',
          },
        },
      },
    };
  }, [dataCfg?.fields?.rows, totalsCfg]);

  const fitHeight = useCallback(async () => {
    const s2 = s2Ref.current;
    if (!s2) return;
    await fitPivotSheetHeight(s2, containerRef.current);
  }, []);

  const handleMounted = useCallback(
    (s2: SpreadSheet) => {
      s2Ref.current = s2;
      void fitHeight();
    },
    [fitHeight],
  );

  const handleAfterRender = useCallback(() => {
    void fitHeight();
  }, [fitHeight]);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;
    const observer = new ResizeObserver(() => {
      void fitHeight();
    });
    observer.observe(host);
    return () => observer.disconnect();
  }, [fitHeight, dataCfg]);

  if (!data) {
    return (
      <ChartViewShell
        title={chart.title}
        titleAlign={chart.config.style?.titleAlign}
        showInlineTitle={showInlineTitle}
        embedded={embedded}
        loading
      />
    );
  }

  if (!dataCfg) {
    return (
      <ChartViewShell
        title={chart.title}
        titleAlign={chart.config.style?.titleAlign}
        showInlineTitle={showInlineTitle}
        embedded={embedded}
        extra={chartQueryExtra(data, showQueryMeta)}
      >
        <Typography.Text type="danger">透视表需配置行、列维度与度量</Typography.Text>
      </ChartViewShell>
    );
  }

  return (
    <ChartViewShell
      title={chart.title}
      titleAlign={chart.config.style?.titleAlign}
      showInlineTitle={showInlineTitle}
      embedded={embedded}
      extra={chartQueryExtra(data, showQueryMeta, 'S2')}
    >
      <div ref={containerRef} className="dashboard-pivot-chart-host">
        <Suspense
          fallback={
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
              <Spin size="small" />
            </div>
          }
        >
          <LazyPivotSheet
            sheetType="pivot"
            dataCfg={dataCfg}
            options={sheetOptions as ComponentProps<typeof LazyPivotSheet>['options']}
            adaptive={{ width: true, height: false }}
            onMounted={handleMounted}
            onAfterRender={handleAfterRender}
          />
        </Suspense>
      </div>
    </ChartViewShell>
  );
}
