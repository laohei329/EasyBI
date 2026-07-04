import { Checkbox, Form, Input, Select, Space, Typography } from 'antd';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../../api/queryKeys';
import { fetchDashboards } from '../../../api/dashboard';
import { fetchDataset } from '../../../api/dataset';
import { useDashboardStore } from '../../../stores/useDashboardStore';
import type { ChartItem } from '../../../types/dashboard';
import type { ChartConfig } from '../../../types/chart';
import { buildDrillPathFieldOptions } from '../../../utils/chartFieldDisplay';
import type { DrillConfig, JumpConfig } from '../../../types/interaction';

interface Props {
  chart: ChartItem;
  /** 仅可编辑时拉取仪表盘列表（跳转目标） */
  canEdit?: boolean;
}

export default function DesignerInteractionPanel({ chart, canEdit = true }: Props) {
  const updateChart = useDashboardStore((s) => s.updateChart);
  const { data: dashboards = [] } = useQuery({
    queryKey: queryKeys.dashboards(),
    queryFn: fetchDashboards,
    enabled: canEdit,
  });
  const { data: dataset } = useQuery({
    queryKey: queryKeys.datasetFields(chart.datasetId ?? ''),
    queryFn: () => fetchDataset(chart.datasetId!),
    enabled: canEdit && !!chart.datasetId,
  });

  const dimOptions = useMemo(
    () => buildDrillPathFieldOptions(chart.config, dataset?.fields ?? []),
    [chart.config, dataset?.fields],
  );

  const drill: DrillConfig = chart.config.drillDown ?? { enabled: false, levels: [] };
  const jump: JumpConfig = chart.config.jump ?? { enabled: false, type: 'dashboard' };

  const patchConfig = (patch: { drillDown?: DrillConfig; jump?: JumpConfig }) => {
    const next: ChartConfig = {
      ...chart.config,
      drillDown: patch.drillDown ?? chart.config.drillDown,
      jump: patch.jump ?? chart.config.jump,
    };
    updateChart(chart.id, { config: next });
  };

  return (
    <div style={{ marginTop: 16 }}>
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        下钻
      </Typography.Title>
      <Checkbox
        checked={!!drill.enabled}
        disabled={dimOptions.length === 0}
        onChange={(e) =>
          patchConfig({
            drillDown: {
              ...drill,
              enabled: e.target.checked,
              levels: drill.levels?.length
                ? drill.levels
                : dimOptions[0]?.value
                  ? [{ field_name: dimOptions[0].value }]
                  : [],
            },
          })
        }
      >
        启用维度下钻
      </Checkbox>
      {dimOptions.length === 0 && (
        <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
          请先配置维度字段后再启用下钻
        </Typography.Text>
      )}
      {drill.enabled && (
        <Form layout="vertical" style={{ marginTop: 8 }}>
          <Form.Item label="下钻路径（按顺序切换维度）">
            <Select
              mode="multiple"
              style={{ width: '100%' }}
              placeholder="选择维度顺序"
              value={(drill.levels ?? []).map((l) => l.field_name)}
              options={dimOptions}
              onChange={(names) =>
                patchConfig({
                  drillDown: {
                    ...drill,
                    levels: names.map((n) => ({ field_name: n })),
                  },
                })
              }
            />
          </Form.Item>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            查看器中点击柱/扇区：先沿路径下钻，末层后触发联动。
          </Typography.Text>
        </Form>
      )}

      <Typography.Title level={5}>跳转</Typography.Title>
      <Checkbox
        checked={!!jump.enabled}
        onChange={(e) => patchConfig({ jump: { ...jump, enabled: e.target.checked } })}
      >
        启用点击跳转
      </Checkbox>
      {jump.enabled && (
        <Form layout="vertical" style={{ marginTop: 8 }}>
          <Form.Item label="跳转类型">
            <Select
              value={jump.type ?? 'dashboard'}
              options={[
                { value: 'dashboard', label: '其他仪表盘' },
                { value: 'url', label: '外链 / 路径' },
              ]}
              onChange={(type) => patchConfig({ jump: { ...jump, type } })}
            />
          </Form.Item>
          {jump.type === 'dashboard' && (
            <Form.Item label="目标仪表盘">
              <Select
                showSearch
                optionFilterProp="label"
                options={dashboards.map((d) => ({ value: d.id, label: d.name }))}
                value={jump.targetDashboardId}
                onChange={(targetDashboardId) => patchConfig({ jump: { ...jump, targetDashboardId } })}
              />
            </Form.Item>
          )}
          {jump.type === 'url' && (
            <Form.Item label="URL 模板">
              <Input
                placeholder="/dashboards/xxx?region={value}"
                value={jump.url}
                onChange={(e) => patchConfig({ jump: { ...jump, url: e.target.value } })}
              />
            </Form.Item>
          )}
          <Form.Item label="参数映射（源字段 → query 参数名）">
            <Select
              mode="tags"
              style={{ width: '100%' }}
              placeholder="默认使用源字段名"
              value={(jump.params ?? []).map((p) => `${p.field}:${p.param}`)}
              onChange={(tags) => {
                const params = tags.map((t) => {
                  const [field, param] = t.includes(':') ? t.split(':', 2) : [t, t];
                  return { field: field.trim(), param: param.trim() };
                });
                patchConfig({ jump: { ...jump, params } });
              }}
            />
          </Form.Item>
          <Space>
            <Checkbox
              checked={!!jump.openInNewTab}
              onChange={(e) => patchConfig({ jump: { ...jump, openInNewTab: e.target.checked } })}
            >
              新标签页打开
            </Checkbox>
          </Space>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 8 }}>
            启用跳转后，点击优先跳转，不再下钻/联动。带参进入目标页时会写入对应筛选器字段。
          </Typography.Paragraph>
        </Form>
      )}
    </div>
  );
}
