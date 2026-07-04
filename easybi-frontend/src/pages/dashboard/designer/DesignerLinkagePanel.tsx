import { Button, Form, Select, Space, Typography, message } from 'antd';
import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { useEffect, useMemo } from 'react';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import type { ChartItem, LinkageRule } from '../../../types/dashboard';
import { flattenLayoutWidgets } from '../../../utils/dashboardLayoutUtils';
import { listChartDimensionFields, toDimensionFieldOptions } from '../../../types/chart';
import { wouldCreateLinkageCycle } from '../../../utils/linkageRules';
import {
  filterCompleteLinkageRules,
  hasIncompleteLinkageRules,
} from './designerLinkageRules';

interface Props {
  widgetId: string;
  chart: ChartItem;
  linkageOutput?: LinkageRule[];
  canEdit?: boolean;
}

function dimOptionsForChart(target?: ChartItem) {
  if (!target) return [];
  return toDimensionFieldOptions(listChartDimensionFields(target.config));
}

export default function DesignerLinkagePanel({
  widgetId,
  chart,
  linkageOutput = [],
  canEdit = true,
}: Props) {
  const layoutConfig = useDashboardStore((s) => s.layoutConfig);
  const charts = useDashboardStore((s) => s.charts);
  const updateWidgetLinkage = useDashboardStore((s) => s.updateWidgetLinkage);
  const [form] = Form.useForm<{ rules: LinkageRule[] }>();

  useEffect(() => {
    form.setFieldsValue({ rules: linkageOutput });
  }, [widgetId, linkageOutput, form]);

  const targetOptions = useMemo(() => {
    return flattenLayoutWidgets(layoutConfig)
      .filter((w) => w.type === 'chart' && w.id !== widgetId)
      .map((w) => {
        const c = charts.find((x) => x.widgetId === w.id || x.id === w.refId);
        return { value: w.id, label: c?.title ?? w.id };
      });
  }, [layoutConfig, charts, widgetId]);

  const sourceDimOptions = useMemo(() => dimOptionsForChart(chart), [chart]);

  const allWidgets = useMemo(() => flattenLayoutWidgets(layoutConfig), [layoutConfig]);

  const resolveTargetChart = (targetWidgetId: string | undefined) => {
    if (!targetWidgetId) return undefined;
    const w = allWidgets.find((x) => x.id === targetWidgetId);
    if (!w) return undefined;
    if (w.refId) return charts.find((c) => c.id === w.refId);
    return charts.find((c) => c.widgetId === w.id);
  };

  const saveRules = (rules: LinkageRule[]) => {
    updateWidgetLinkage(widgetId, { linkageOutput: rules });
  };

  const hasIncompleteRules = hasIncompleteLinkageRules;

  const sanitizeRules = (raw: LinkageRule[] | undefined): LinkageRule[] | null => {
    const rules = filterCompleteLinkageRules(raw);
    if (!rules?.length) return rules ?? [];
    for (const r of rules) {
      if (wouldCreateLinkageCycle(allWidgets, widgetId, r.targetWidgetId)) {
        message.error('联动不能形成环路');
        return null;
      }
      r.sourceWidgetId = widgetId;
      if (!r.targetFieldId) {
        const targetChart = resolveTargetChart(r.targetWidgetId);
        const targetDims = dimOptionsForChart(targetChart);
        r.targetFieldId = targetDims[0]?.value ?? r.sourceFieldId;
      }
    }
    return rules;
  };

  return (
    <div style={{ marginTop: 12 }}>
      <Typography.Text type="secondary">联动输出（点击本图后影响的目标）</Typography.Text>
      <Form
        form={form}
        layout="vertical"
        disabled={!canEdit}
        initialValues={{ rules: linkageOutput }}
        onValuesChange={(_, all) => {
          const raw = all.rules as LinkageRule[] | undefined;
          if (hasIncompleteRules(raw)) {
            return;
          }
          const next = sanitizeRules(raw);
          if (next === null) {
            form.setFieldsValue({ rules: linkageOutput });
            return;
          }
          saveRules(next ?? []);
        }}
      >
        <Form.List name="rules">
          {(fields, { add, remove }) => (
            <>
              {fields.map((field) => (
                <Space key={field.key} align="start" style={{ display: 'flex', marginBottom: 8 }}>
                  <Form.Item
                    name={[field.name, 'sourceFieldId']}
                    rules={[{ required: true, message: '源字段' }]}
                  >
                    <Select
                      style={{ width: 140 }}
                      placeholder="源维度"
                      options={sourceDimOptions}
                    />
                  </Form.Item>
                  <Form.Item
                    name={[field.name, 'targetWidgetId']}
                    rules={[{ required: true, message: '目标' }]}
                  >
                    <Select
                      style={{ width: 140 }}
                      placeholder="目标图表"
                      options={targetOptions}
                      onChange={(targetId) => {
                        if (
                          targetId &&
                          wouldCreateLinkageCycle(allWidgets, widgetId, targetId)
                        ) {
                          message.error('联动不能形成环路');
                          form.setFieldValue(['rules', field.name, 'targetWidgetId'], undefined);
                        }
                      }}
                    />
                  </Form.Item>
                  <Form.Item noStyle shouldUpdate>
                    {({ getFieldValue }) => {
                      const targetId = getFieldValue(['rules', field.name, 'targetWidgetId']) as
                        | string
                        | undefined;
                      const targetChart = resolveTargetChart(targetId);
                      const targetDims = dimOptionsForChart(targetChart);
                      return (
                        <Form.Item name={[field.name, 'targetFieldId']}>
                          <Select
                            style={{ width: 120 }}
                            placeholder="目标字段"
                            allowClear
                            options={targetDims}
                          />
                        </Form.Item>
                      );
                    }}
                  </Form.Item>
                  <MinusCircleOutlined onClick={() => remove(field.name)} />
                </Space>
              ))}
              <Button
                type="dashed"
                size="small"
                icon={<PlusOutlined />}
                disabled={!canEdit}
                onClick={() => {
                  add({
                    sourceWidgetId: widgetId,
                    sourceFieldId: sourceDimOptions[0]?.value ?? '',
                    targetWidgetId: '',
                    targetFieldId: '',
                  });
                }}
              >
                添加联动目标
              </Button>
              <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 8 }}>
                未配置时默认：点击后联动除本图外全部图表。保存仪表盘后持久化。
              </Typography.Paragraph>
            </>
          )}
        </Form.List>
      </Form>
    </div>
  );
}
