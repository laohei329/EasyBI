import { Button, Typography, message } from 'antd';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ChartWidget from '../../../components/charts/ChartWidget';
import DrillBreadcrumb from '../../../components/dashboard/DrillBreadcrumb';
import type { ChartQueryResult } from '../../../types/chart';
import type { ChartItem } from '../../../types/dashboard';
import type { DrillStackEntry } from '../../../types/interaction';
import { exportChartAsPng } from '../../../utils/exportChart';
import { exportChartExcelAsync } from '../../../api/export';
import { axiosErrorMessage } from '../../../api/request';
import type { DashboardQueryBody } from '../../../utils/dashboardQueryFilters';
import { translateChartQueryError } from '../../../utils/messages';

interface Props {
  chart: ChartItem;
  previewData?: ChartQueryResult;
  batchLoading?: boolean;
  drillStack: DrillStackEntry[];
  exportQueryBody: DashboardQueryBody | undefined;
  onDrillPop?: (chartId: string, depth: number) => void;
  onDrillClear?: (chartId: string) => void;
  onChartSliceClick?: (chartId: string, fieldName: string, value: string) => void;
  /** 浮窗标题栏已展示标题时隐藏面板内标题 */
  showHeader?: boolean;
}

/** 图表配置时的实时预览（独立于右侧表单，便于对照画布） */
export default function DesignerChartPreviewPanel({
  chart,
  previewData,
  batchLoading,
  drillStack,
  exportQueryBody,
  onDrillPop,
  onDrillClear,
  onChartSliceClick,
  showHeader = true,
}: Props) {
  const navigate = useNavigate();
  const previewError =
    previewData?.configIncomplete || !previewData?.error
      ? null
      : translateChartQueryError(previewData.error);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportProgress, setExportProgress] = useState<number | null>(null);

  const handleExportExcel = async () => {
    if (exportingExcel) return;
    setExportingExcel(true);
    setExportProgress(0);
    try {
      await exportChartExcelAsync(chart.id, chart.title ?? 'chart', exportQueryBody, {
        onProgress: (task) => setExportProgress(task.progress),
      });
      message.success('Excel 已下载');
    } catch (e: unknown) {
      message.error(axiosErrorMessage(e));
    } finally {
      setExportingExcel(false);
      setExportProgress(null);
    }
  };

  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        padding: 12,
        boxSizing: 'border-box',
      }}
    >
      {showHeader && (
        <Typography.Title level={5} style={{ marginTop: 0, marginBottom: 8 }}>
          实时预览
          <Typography.Text type="secondary" style={{ fontSize: 12, marginLeft: 8, fontWeight: 400 }}>
            {chart.title}
          </Typography.Text>
        </Typography.Title>
      )}
      {batchLoading && !previewData && (
        <Typography.Text type="secondary" style={{ marginBottom: 8 }}>
          查询中…
        </Typography.Text>
      )}
      {previewError && (
        <Typography.Text type="danger" style={{ display: 'block', marginBottom: 8 }}>
          {previewError}
        </Typography.Text>
      )}
      <DrillBreadcrumb
        chartId={chart.id}
        chartTitle={chart.title}
        stack={drillStack}
        onPop={(chartId, depth) => onDrillPop?.(chartId, depth)}
        onClear={(chartId) => onDrillClear?.(chartId)}
      />
      <div
        className={chart.chartType === 'kpi' ? 'dashboard-kpi-preview' : undefined}
        style={{ flex: 1, minHeight: chart.chartType === 'kpi' ? 160 : 240, overflow: 'auto' }}
        data-chart-export={chart.id}
      >
        <ChartWidget
          key={`${chart.id}-${chart.chartType}-${JSON.stringify(chart.config)}-${previewData?.queryTimeMs ?? 'idle'}`}
          chart={chart}
          data={previewData}
          drillStack={drillStack}
          onSliceClick={
            onChartSliceClick
              ? (fieldName, value) => onChartSliceClick(chart.id, fieldName, value)
              : undefined
          }
          embedded
          showInlineTitle={chart.chartType !== 'kpi'}
          showQueryMeta
        />
      </div>
      <div style={{ flexShrink: 0, marginTop: 12, paddingTop: 12, borderTop: '1px solid #f0f0f0' }}>
        <Button size="small" onClick={() => exportChartAsPng(chart.id, chart.title ?? 'chart')}>
          导出 PNG
        </Button>
        <Button
          size="small"
          style={{ marginLeft: 8 }}
          loading={exportingExcel}
          onClick={() => void handleExportExcel()}
        >
          {exportingExcel
            ? `导出 Excel${exportProgress != null ? ` ${exportProgress}%` : '…'}`
            : '导出 Excel'}
        </Button>
        <Button
          type="link"
          size="small"
          style={{ paddingLeft: 4 }}
          onClick={() => navigate('/export/tasks')}
        >
          导出任务
        </Button>
      </div>
    </div>
  );
}
