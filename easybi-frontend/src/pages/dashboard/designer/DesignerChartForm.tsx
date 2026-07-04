import { Form, Typography } from 'antd';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ChartEditorPanel from '../../../plugins/charts/ChartEditorPanel';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import { syncDrillWithDimensions } from '../../../utils/drillDown';
import { validateChartConfig, formatChartConfigIssues, formatForeignChartFieldWarnings } from '../../../utils/validateChartConfig';
import type { ChartItem } from '../../../types/dashboard';
import type { ChartQueryResult, ChartType } from '../../../types/chart';
import { normalizeFormChart, resolveChartType } from './designerChartConfig';
import { registerDesignerChartFormFlush } from './designerChartFormFlush';
import { normalizePersistedChartConfig, stripEmptyFieldBindings } from '../../../types/chart';
function chartFormSnapshot(chart: ChartItem): string {
  const c = normalizeFormChart(chart);
  return JSON.stringify({
    id: c.id,
    title: c.title,
    chartType: c.chartType,
    datasetId: c.datasetId,
    config: c.config,
    rows: c.config?.rows,
    columns: c.config?.columns,
  });
}

interface Props {
  chart: ChartItem;
  /** 选中组件 id，切换选中时强制回填表单 */
  selectionKey: string;
  datasetOptions: { value: string; label: string }[];
  previewQuery?: ChartQueryResult;
  canEdit?: boolean;
  onChartChange: (patch: Partial<ChartItem>) => void;
}

/**
 * 每张图独立 Form 实例（key=chart.id），避免切换选中时类型/维度串到上一张图。
 */
export default function DesignerChartForm({
  chart,
  selectionKey,
  datasetOptions,
  previewQuery,
  canEdit = true,
  onChartChange,
}: Props) {
  const [form] = Form.useForm<{ charts: ChartItem[] }>();
  const [configHint, setConfigHint] = useState<string | null>(null);
  const [foreignWarning, setForeignWarning] = useState<string | null>(null);
  const hydratingRef = useRef(false);
  const editHistoryPushedRef = useRef(false);
  const syncTimerRef = useRef<number>();
  const chartIdRef = useRef(chart.id);
  chartIdRef.current = chart.id;

  const snapshot = chartFormSnapshot(chart);
  const initialValues = useMemo(() => ({ charts: [normalizeFormChart(chart)] }), [snapshot]);

  const mergedDatasetOptions = useMemo(() => {
    const opts = [...datasetOptions];
    if (chart.datasetId && !opts.some((o) => o.value === chart.datasetId)) {
      opts.unshift({ value: chart.datasetId, label: chart.datasetId });
    }
    return opts;
  }, [datasetOptions, chart.datasetId]);

  const refreshConfigFeedback = (
    config: ChartItem['config'],
    chartType: ChartType,
    datasetId?: string,
  ) => {
    setForeignWarning(formatForeignChartFieldWarnings({ ...config, chartType }, chartType));
    const issues = validateChartConfig(config, chartType, { datasetId });
    setConfigHint(issues.length ? formatChartConfigIssues(issues) : null);
  };

  const applyFormToStore = useCallback(() => {
    if (hydratingRef.current) return;
    const c = form.getFieldValue('charts')?.[0];
    if (!c) return;
    const chartType = resolveChartType(c);
    if (!chartType) return;
    const storeChart =
      useDashboardStore.getState().charts.find((x) => x.id === chartIdRef.current) ?? chart;
    if (!editHistoryPushedRef.current) {
      useDashboardStore.getState().pushHistoryBeforeChartEdit();
      editHistoryPushedRef.current = true;
    }
    const formConfig = (form.getFieldValue(['charts', 0, 'config']) as ChartItem['config'] | undefined)
      ?? c.config;
    const mergedRaw = stripEmptyFieldBindings({
      ...storeChart.config,
      ...(formConfig ?? {}),
      chartType,
      drillDown: storeChart.config?.drillDown ?? formConfig?.drillDown,
      jump: storeChart.config?.jump ?? formConfig?.jump,
      // 表单为编辑态唯一来源；勿在槽位变少时回退 store（否则删列/删度量不生效）
      dimensions: formConfig?.dimensions ?? storeChart.config?.dimensions,
      measures: formConfig?.measures ?? storeChart.config?.measures,
    });
    const mergedConfig = syncDrillWithDimensions(
      normalizePersistedChartConfig(mergedRaw, chartType),
    );
    const rawConfig = {
      ...storeChart.config,
      ...(formConfig ?? {}),
      chartType,
    };
    const prevDim = storeChart.config?.dimensions?.[0]?.field_name;
    const nextDim = mergedConfig.dimensions?.[0]?.field_name;
    if (prevDim !== nextDim) {
      useDashboardStore.getState().clearDrillStack(storeChart.id);
    }
    onChartChange({
      datasetId: c.datasetId?.trim() ? c.datasetId : undefined,
      chartType,
      title: c.title ?? storeChart.title,
      config: mergedConfig,
    });
    refreshConfigFeedback(rawConfig, chartType, c.datasetId ?? storeChart.datasetId);
  }, [chart, form, onChartChange]);

  const syncFromForm = useCallback(
    (immediate = false) => {
      if (hydratingRef.current) return;
      if (immediate) {
        window.clearTimeout(syncTimerRef.current);
        applyFormToStore();
        return;
      }
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = window.setTimeout(applyFormToStore, 0);
    },
    [applyFormToStore],
  );

  /** 仅切换图表/组件时回填表单；勿监听整份 config，否则字段槽位写入会被 reset 冲掉 */
  useEffect(() => {
    editHistoryPushedRef.current = false;
    hydratingRef.current = true;
    const c = normalizeFormChart(chart);
    form.setFieldsValue({ charts: [c] });
    refreshConfigFeedback(chart.config, c.chartType as ChartType, c.datasetId);
    queueMicrotask(() => {
      hydratingRef.current = false;
    });
  }, [chart.id, selectionKey, form]);

  useEffect(
    () => () => {
      window.clearTimeout(syncTimerRef.current);
    },
    [],
  );

  useEffect(() => registerDesignerChartFormFlush(() => syncFromForm(true)), [syncFromForm]);

  return (
    <Form form={form} layout="vertical" initialValues={initialValues} onValuesChange={() => syncFromForm()}>
      {foreignWarning && (
        <Typography.Text type="warning" style={{ display: 'block', marginBottom: 8, fontSize: 12 }}>
          配置警告（保存前需清理）：{foreignWarning}
        </Typography.Text>
      )}
      {configHint && (
        <Typography.Text type="warning" style={{ display: 'block', marginBottom: 8, fontSize: 12 }}>
          配置待完善：{configHint}
        </Typography.Text>
      )}
      {/* 注册 config 路径，使维度/度量等程序化写入能被 Form 追踪 */}
      <Form.Item name={['charts', 0, 'config']} hidden preserve>
        <span />
      </Form.Item>
      <ChartEditorPanel
        listIndex={0}
        form={form}
        datasetOptions={mergedDatasetOptions}
        previewQuery={previewQuery}
        canEdit={canEdit}
        onAfterPatch={() => syncFromForm()}
      />
    </Form>
  );
}
