import { Button, Checkbox, Form, Input, Select, Space, Typography } from 'antd';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../../api/queryKeys';
import { fetchDataset } from '../../../api/dataset';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import type { FilterConfig } from '../../../types/dashboard';
import { flattenLayoutWidgetsForMode } from '../../../utils/dashboardLayoutUtils';
import { resolveFilterDatasetId } from '../../../utils/filterDataset';
import { validateFilterConfig, formatFilterConfigIssues, type FilterConfigIssue } from '../../../utils/validateFilterConfig';
import DatasetFieldPanel from './DatasetFieldPanel';

import { migrateFilterConfig } from '../../../utils/configMigrationCore';
import { normalizeRangeFilterFields } from '../../../utils/filterRangeUtils';

const FILTER_TYPES = [
  { value: 'select', label: '下拉筛选' },
  { value: 'dateRange', label: '日期区间' },
  { value: 'range', label: '数值区间' },
  { value: 'tree', label: '树形筛选' },
  { value: 'input', label: '文本输入筛选' },
  { value: 'button', label: '按钮组筛选' },
];

const RANGE_VARIANTS = [
  { value: 'input', label: '双输入框' },
  { value: 'slider', label: '滑块' },
];

/** 表单 onValuesChange 防抖，避免每次键入都写 store */
const APPLY_DEBOUNCE_MS = 400;

/** 设计器表单字段：含 cascade 平铺字段；持久化时写入 cascadeFrom */
type FilterDesignerFormValues = FilterConfig & {
  cascadeParentId?: string;
  cascadeLinkField?: string;
};

/** 旧版手工 options/treeData，迁移后清除 */
type LegacyFilterConfig = FilterConfig & {
  options?: unknown[];
  treeData?: unknown[];
};

interface Props {
  widgetId: string;
  config: FilterConfig;
  datasetOptions: { value: string; label: string }[];
  canEdit?: boolean;
}

export default function DesignerFilterPanel({
  widgetId,
  config,
  datasetOptions,
  canEdit = true,
}: Props) {
  const charts = useDashboardStore((s) => s.charts);
  const layoutConfig = useDashboardStore((s) => s.layoutConfig);
  const layoutMode = useDashboardStore((s) => s.layoutMode);
  const updateWidgetConfig = useDashboardStore((s) => s.updateWidgetConfig);
  const removeWidget = useDashboardStore((s) => s.removeWidget);
  const [form] = Form.useForm<FilterDesignerFormValues>();
  const applyTimerRef = useRef<number>();
  const [configIssues, setConfigIssues] = useState<FilterConfigIssue[]>([]);
  const configHint = configIssues.length ? formatFilterConfigIssues(configIssues) : null;
  const issueMap = useMemo(
    () => Object.fromEntries(configIssues.map((i) => [i.field, i.message])),
    [configIssues],
  );

  const fieldHelp = (field: string) => issueMap[field];
  const fieldStatus = (field: string) => (issueMap[field] ? 'warning' as const : undefined);

  const syncValidation = (cfg: FilterConfig) => {
    const issues = validateFilterConfig(cfg);
    setConfigIssues(issues);
  };

  const chartOptions = useMemo(() => {
    const onCanvas = new Set(
      flattenLayoutWidgetsForMode(layoutConfig, layoutMode)
        .filter((w) => w.type === 'chart')
        .map((w) => w.id),
    );
    return charts
      .filter((c) => c.widgetId && onCanvas.has(c.widgetId))
      .map((c) => ({ value: c.id, label: c.title ?? c.id }));
  }, [layoutConfig, layoutMode, charts]);

  const defaultDatasetId = charts.find((c) => c.datasetId)?.datasetId;

  useEffect(() => {
    const migrated = migrateFilterConfig(config);
    const legacy = config as LegacyFilterConfig;
    const datasetId = resolveFilterDatasetId(migrated, charts, defaultDatasetId);
    form.setFieldsValue({
      ...migrated,
      datasetId,
      targetChartIds: migrated.targetChartIds ?? [],
      treeParentField: migrated.treeParentField,
      cascadeParentId: migrated.cascadeFrom?.widgetId,
      cascadeLinkField: migrated.cascadeFrom?.linkFieldName,
    });
    if (
      config.datasetId !== datasetId ||
      legacy.options?.length ||
      legacy.treeData?.length ||
      config.filterType !== migrated.filterType
    ) {
      updateWidgetConfig(widgetId, {
        ...migrated,
        datasetId,
        options: undefined,
        treeData: undefined,
      });
    }
    syncValidation({ ...migrated, datasetId });
  }, [widgetId, config, form, charts, defaultDatasetId, updateWidgetConfig]);

  const filterType = Form.useWatch('filterType', form);
  const datasetId = Form.useWatch('datasetId', form) as string | undefined;
  const fieldName = Form.useWatch('fieldName', form) as string | undefined;
  const cascadeParentId = Form.useWatch('cascadeParentId', form) as string | undefined;

  const parentFilterOptions = useMemo(() => {
    const options: { value: string; label: string }[] = [];
    for (const w of flattenLayoutWidgetsForMode(layoutConfig, layoutMode)) {
      if (w.type !== 'filter' || w.id === widgetId) continue;
      const fc = w.config as FilterConfig;
      options.push({
        value: w.id,
        label: fc.label ?? fc.fieldName ?? w.id,
      });
    }
    return options;
  }, [layoutConfig, layoutMode, widgetId]);

  const { data: dataset } = useQuery({
    queryKey: queryKeys.datasetFields(datasetId),
    queryFn: () => fetchDataset(datasetId!),
    enabled: canEdit && !!datasetId,
  });

  const dimensionFieldOptions = useMemo(
    () =>
      (dataset?.fields ?? [])
        .filter((f) => f.fieldRole !== 'measure')
        .map((f) => ({
          value: f.fieldName,
          label: f.displayName ? `${f.displayName} (${f.fieldName})` : f.fieldName,
        })),
    [dataset?.fields],
  );

  const apply = useCallback(() => {
    const v = form.getFieldsValue();
    const targets = v.targetChartIds?.length ? v.targetChartIds : undefined;
    const resolvedDatasetId = v.datasetId?.trim() || resolveFilterDatasetId(v, charts, defaultDatasetId);
    const rawType = v.filterType ?? 'select';
    const rangeFields = normalizeRangeFilterFields(rawType, v);
    const nextConfig: FilterConfig = migrateFilterConfig({
      fieldName: v.fieldName,
      label: v.label,
      filterType: rangeFields?.filterType ?? rawType,
      rangeVariant: rangeFields?.rangeVariant,
      datasetId: resolvedDatasetId,
      rangeMin: rangeFields?.rangeMin,
      rangeMax: rangeFields?.rangeMax,
      rangeStep: rangeFields?.rangeStep,
      treeParentField: rawType === 'tree' ? v.treeParentField || undefined : undefined,
      cascadeFrom: v.cascadeParentId
        ? {
            widgetId: v.cascadeParentId,
            linkFieldName: v.cascadeLinkField?.trim() || undefined,
          }
        : undefined,
      targetChartIds: targets,
    });
    updateWidgetConfig(widgetId, nextConfig as unknown as Record<string, unknown>);
    syncValidation(nextConfig);
  }, [widgetId, charts, defaultDatasetId, updateWidgetConfig, form]);

  const scheduleApply = useCallback(() => {
    window.clearTimeout(applyTimerRef.current);
    applyTimerRef.current = window.setTimeout(() => apply(), APPLY_DEBOUNCE_MS);
  }, [apply]);

  useEffect(() => () => window.clearTimeout(applyTimerRef.current), []);

  return (
    <div style={{ padding: 12 }}>
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        筛选器配置
      </Typography.Title>
      {configHint && (
        <Typography.Text type="warning" style={{ display: 'block', marginBottom: 8, fontSize: 12 }}>
          配置待完善：{configHint}
        </Typography.Text>
      )}
      <Form form={form} layout="vertical" onValuesChange={scheduleApply}>
        <Form.Item name="label" label="显示名称" rules={[{ required: true }]}>
          <Input placeholder="如：地区" />
        </Form.Item>
        <Form.Item
          name="datasetId"
          label="数据集"
          rules={[{ required: true, message: '请选择数据集' }]}
          validateStatus={fieldStatus('datasetId')}
          help={fieldHelp('datasetId')}
        >
          <Select options={datasetOptions} placeholder="选项从该数据集查询" />
        </Form.Item>
        <Form.Item
          name="fieldName"
          label="绑定字段"
          rules={[{ required: true }]}
          validateStatus={fieldStatus('fieldName')}
          help={fieldHelp('fieldName')}
        >
          <Select
            options={dimensionFieldOptions}
            showSearch
            allowClear
            placeholder={datasetId ? '选择维度字段' : '请先选择数据集'}
            disabled={!datasetId}
          />
        </Form.Item>
        {datasetId && fieldName && (
          <DatasetFieldPanel
            datasetId={datasetId}
            canEdit={canEdit}
            onFieldClick={(field) => {
              form.setFieldsValue({
                fieldName: field.fieldName,
                label: field.displayName ?? field.fieldName,
              });
              apply();
            }}
          />
        )}
        <Form.Item name="filterType" label="筛选类型">
          <Select options={FILTER_TYPES} />
        </Form.Item>
        {filterType === 'tree' && (
          <Form.Item
            name="treeParentField"
            label="树形父级字段（可选）"
            tooltip="指定后按父字段分组展示；不选则为平铺列表"
            validateStatus={fieldStatus('treeParentField')}
            help={fieldHelp('treeParentField')}
          >
            <Select
              allowClear
              options={dimensionFieldOptions.filter((o) => o.value !== fieldName)}
              placeholder="不选则平铺"
              disabled={!datasetId}
            />
          </Form.Item>
        )}
        {filterType === 'range' && (
          <>
            <Form.Item
              name="rangeVariant"
              label="展示方式"
              initialValue="input"
              validateStatus={fieldStatus('rangeVariant')}
              help={fieldHelp('rangeVariant')}
            >
              <Select options={RANGE_VARIANTS} />
            </Form.Item>
            <Form.Item
              name="rangeMin"
              label="最小值"
              validateStatus={fieldStatus('rangeMin')}
              help={fieldHelp('rangeMin')}
            >
              <Input type="number" placeholder="0" />
            </Form.Item>
            <Form.Item name="rangeMax" label="最大值">
              <Input type="number" placeholder="100" />
            </Form.Item>
            <Form.Item
              name="rangeStep"
              label="步长"
              validateStatus={fieldStatus('rangeStep')}
              help={fieldHelp('rangeStep')}
            >
              <Input type="number" placeholder="1" />
            </Form.Item>
          </>
        )}
        {(filterType === 'select' || filterType === 'button' || filterType === 'tree') && (
          <Typography.Paragraph type="secondary" style={{ fontSize: 11 }}>
            选项从所选数据集的绑定字段去重查询，无需手工维护列表
          </Typography.Paragraph>
        )}
        {(filterType === 'select' || filterType === 'button' || filterType === 'tree') && (
          <>
            <Form.Item
              name="cascadeParentId"
              label="上级筛选器（级联）"
              tooltip="选项随上级筛选器当前选中值动态变化"
            >
              <Select allowClear options={parentFilterOptions} placeholder="无级联" />
            </Form.Item>
            {cascadeParentId && (
              <Form.Item
                name="cascadeLinkField"
                label="关联字段"
                tooltip="本数据集中与上级值对应的字段；留空则与上级绑定字段同名"
              >
                <Select
                  allowClear
                  options={dimensionFieldOptions}
                  placeholder="默认同上级字段名"
                  disabled={!datasetId}
                />
              </Form.Item>
            )}
          </>
        )}
        <Form.Item
          name="targetChartIds"
          label="影响图表"
          tooltip="不选表示作用于当前画布内全部图表；值为 chartId"
        >
          <Checkbox.Group options={chartOptions} />
        </Form.Item>
      </Form>
      <Space style={{ marginTop: 8 }}>
        <Button danger size="small" onClick={() => removeWidget(widgetId)}>
          删除组件
        </Button>
      </Space>
    </div>
  );
}
