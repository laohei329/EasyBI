import { Alert, Card, Spin, Typography } from 'antd';
import { Suspense, useEffect, useState } from 'react';
import { getChartPlugin, loadChartPlugin } from '../../plugins/charts/registry';
import type { ChartItem } from '../../types/dashboard';
import type { ChartQueryResult } from '../../types/chart';
import type { ChartType } from '../../types/chart';
import type { DrillStackEntry } from '../../types/interaction';
import { applyDrillToChartConfig, isDrillEnabled } from '../../utils/drillDown';
import { translateChartQueryError } from '../../utils/messages';

interface Props {
  chart: ChartItem;
  data?: ChartQueryResult;
  queryPending?: boolean;
  drillStack?: DrillStackEntry[];
  onSliceClick?: (fieldName: string, value: string) => void;
  embedded?: boolean;
  showInlineTitle?: boolean;
  showQueryMeta?: boolean;
  editable?: boolean;
}

/**
 * 图表容器：按 chartType 从插件注册表解析 View 组件渲染。
 */
export default function ChartWidget({
  chart,
  data,
  queryPending,
  drillStack = [],
  onSliceClick,
  embedded,
  showInlineTitle,
  showQueryMeta = embedded,
  editable,
}: Props) {
  const effectiveChart: ChartItem = isDrillEnabled(chart.config)
    ? { ...chart, config: applyDrillToChartConfig(chart.config, drillStack) }
    : chart;
  const chartType = effectiveChart.chartType as ChartType;
  const [pluginReady, setPluginReady] = useState(() => !!getChartPlugin(chartType));
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (getChartPlugin(chartType)) {
      setPluginReady(true);
      setLoadError(null);
      return;
    }
    setPluginReady(false);
    setLoadError(null);
    void loadChartPlugin(chartType)
      .then((plugin) => {
        if (cancelled) return;
        if (plugin) {
          setPluginReady(true);
          setLoadError(null);
        } else {
          setLoadError(`未注册的图表类型：${chartType}`);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : '图表插件加载失败';
        setLoadError(message);
      });
    return () => {
      cancelled = true;
    };
  }, [chartType]);

  const plugin = getChartPlugin(chartType);

  if (data?.configIncomplete) {
    const hint = (
      <Typography.Text type="secondary" style={{ margin: 0, fontSize: 12 }}>
        请完善图表配置后预览
      </Typography.Text>
    );
    if (!embedded) {
      return (
        <Card title={chart.title} size="small">
          {hint}
        </Card>
      );
    }
    return (
      <div
        style={{
          height: '100%',
          width: '100%',
          minHeight: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 8,
        }}
      >
        {hint}
      </div>
    );
  }

  if (data?.error) {
    const errView = (
      <Typography.Paragraph type="danger" style={{ margin: 0, fontSize: 12 }}>
        {translateChartQueryError(data.error)}
      </Typography.Paragraph>
    );
    if (!embedded) {
      return (
        <Card title={chart.title} size="small">
          {errView}
        </Card>
      );
    }
    return (
      <div
        style={{
          height: '100%',
          width: '100%',
          minHeight: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 8,
        }}
      >
        {errView}
      </div>
    );
  }

  if (loadError) {
    const errView = <Alert type="error" message={loadError} showIcon style={{ fontSize: 12 }} />;
    if (!embedded) {
      return (
        <Card title={chart.title} size="small">
          {errView}
        </Card>
      );
    }
    return (
      <div style={{ height: '100%', width: '100%', minHeight: 0, padding: 8, overflow: 'auto' }}>
        {errView}
      </div>
    );
  }

  if (!pluginReady || !plugin) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <Spin size="small" />
      </div>
    );
  }

  const View = plugin.View;
  const view = (
    <Suspense
      fallback={
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
          <Spin size="small" />
        </div>
      }
    >
      <View
        chart={effectiveChart}
        data={data}
        queryPending={queryPending}
        drillStack={drillStack}
        onSliceClick={onSliceClick}
        embedded={embedded}
        showInlineTitle={showInlineTitle}
        showQueryMeta={showQueryMeta}
        editable={editable}
      />
    </Suspense>
  );
  if (!embedded) return view;
  return (
    <div style={{ height: '100%', width: '100%', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      {view}
    </div>
  );
}
