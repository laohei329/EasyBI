import { Input, Select, Space, Typography, Form } from 'antd';
import type { FormInstance } from 'antd';
import { useCallback, useEffect, useMemo, useReducer, useState, type CSSProperties } from 'react';
import type { ChartConfig, ChartType } from '../../../types/chart';
import { getChartFamily } from '../../../types/chart';
import { narrowFormConfig } from './designerChartConfig';
import { normalizeTableHeaderAlias } from './chartFieldAlias';
import type { ChartItem } from '../../../types/dashboard';
import type { ChartPlugin } from '../../../plugins/charts/types';
import DatasetFieldPanel from './DatasetFieldPanel';
import type { DatasetField } from '../../../types/dataset';
import {
  defaultZoneForRole,
  getChartFieldZones,
  isSingleDimensionSlot,
  type FieldZoneDef,
  type FieldZoneKey,
} from './chartFieldZones';
import { readFieldDragPayload } from '../../../utils/fieldDrag';

import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../../api/queryKeys';
import { fetchDataset } from '../../../api/dataset';
import {
  aggregationOptions,
  DATE_GRANULARITY_OPTIONS,
  defaultAggregation,
  isDateField,
  isNumericField,
} from './fieldMeta';
import { resolveChartEditorMeta } from './chartEditorCapabilities';

type DimItem = {
  field_name: string;
  display_name?: string;
  dateGranularity?: 'day' | 'month' | 'year';
};
type MeaItem = { field_name: string; aggregation?: string; alias?: string };

function zoneAcceptsField(zone: FieldZoneDef, field: DatasetField, role: 'dimension' | 'measure'): boolean {
  if (zone.accept === 'any') {
    return true;
  }
  if (zone.accept === 'measure') {
    // 度量槽：数值字段、度量角色，或文本维度（可聚合为计数）
    return role === 'measure' || isNumericField(field) || role === 'dimension';
  }
  return role === 'dimension' || !isNumericField(field);
}

function resolveTargetZone(
  zones: ReturnType<typeof getChartFieldZones>,
  activeZone: FieldZoneKey | null,
  field: DatasetField,
  role: 'dimension' | 'measure',
): FieldZoneKey | null {
  const activeDef = activeZone ? zones.find((z) => z.key === activeZone) : undefined;
  if (activeDef && zoneAcceptsField(activeDef, field, role)) {
    return activeZone;
  }
  if (role === 'measure') {
    return zones.find((z) => z.key === 'measures')?.key ?? defaultZoneForRole(zones, 'measure');
  }
  if (isNumericField(field)) {
    return defaultZoneForRole(zones, 'measure') ?? defaultZoneForRole(zones, 'dimension');
  }
  return defaultZoneForRole(zones, 'dimension');
}

interface Props {
  listIndex: number;
  form: FormInstance;
  chartType: ChartType | undefined;
  plugin: ChartPlugin | undefined;
  datasetId?: string;
  canEdit?: boolean;
  onAfterPatch?: () => void;
}

function zoneList(
  config: ChartConfig,
  key: FieldZoneKey,
  chartType?: ChartType,
): DimItem[] | MeaItem[] {
  const cfg =
    chartType && config.chartType === chartType
      ? narrowFormConfig(config, chartType)
      : config;
  if (key === 'dimensions') return cfg.dimensions ?? [];
  if (key === 'series') return (cfg as ChartConfig).series ?? [];
  if (key === 'rows') {
    return chartType && getChartFamily(chartType) === 'pivot'
      ? ((cfg as ChartConfig).rows ?? [])
      : [];
  }
  if (key === 'columns') {
    return chartType && getChartFamily(chartType) === 'pivot'
      ? ((cfg as ChartConfig).columns ?? [])
      : [];
  }
  return cfg.measures ?? [];
}

function filledDims(items: DimItem[]): DimItem[] {
  return items.filter((d) => (d.field_name ?? '').trim() !== '');
}

function filledMeasures(items: MeaItem[]): MeaItem[] {
  return items.filter((m) => (m.field_name ?? '').trim() !== '');
}

/** 柱/线/饼等单维度图表：新字段替换旧维度，而非追加 */
function setZoneList(config: ChartConfig, key: FieldZoneKey, list: DimItem[] | MeaItem[]): ChartConfig {
  const next = { ...config };
  if (key === 'dimensions') next.dimensions = list as DimItem[];
  else if (key === 'series') next.series = list as DimItem[];
  else if (key === 'rows') next.rows = list as DimItem[];
  else if (key === 'columns') next.columns = list as DimItem[];
  else next.measures = list as MeaItem[];
  return next;
}

function fieldUsedInOtherZone(
  cfg: ChartConfig,
  zoneKey: FieldZoneKey,
  fieldName: string,
  chartType?: ChartType,
): boolean {
  if (zoneKey !== 'dimensions' && zoneKey !== 'series') return false;
  const otherKey = zoneKey === 'dimensions' ? 'series' : 'dimensions';
  return (zoneList(cfg, otherKey, chartType) as DimItem[]).some((d) => d.field_name === fieldName);
}

export default function ChartFieldBinder({
  listIndex,
  form,
  chartType,
  plugin,
  datasetId,
  canEdit = true,
  onAfterPatch,
}: Props) {
  const watchedConfig = Form.useWatch(['charts', listIndex, 'config'], form) as ChartConfig | undefined;

  const editorMeta = useMemo(() => resolveChartEditorMeta(chartType), [chartType, plugin]);
  const zones = useMemo(
    () => getChartFieldZones(chartType, editorMeta, watchedConfig),
    [chartType, editorMeta, watchedConfig],
  );
  const [activeZone, setActiveZone] = useState<FieldZoneKey | null>(
    () => zones[0]?.key ?? null,
  );
  const [, forceRender] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    setActiveZone(zones[0]?.key ?? null);
  }, [chartType, zones]);

  const { data: dataset } = useQuery({
    queryKey: queryKeys.datasetFields(datasetId),
    queryFn: () => fetchDataset(datasetId!),
    enabled: canEdit && !!datasetId,
  });
  const fieldByName = useMemo(
    () => new Map((dataset?.fields ?? []).map((f) => [f.fieldName, f])),
    [dataset?.fields],
  );

  const patchConfig = useCallback(
    (updater: (cfg: ChartConfig) => ChartConfig) => {
      const charts = (form.getFieldValue('charts') as ChartItem[]) ?? [];
      const prev = charts[listIndex];
      if (!prev) return;
      const baseConfig = chartType
        ? narrowFormConfig({ ...(prev.config ?? {}), chartType }, chartType)
        : ({ ...(prev.config ?? {}) } as ChartConfig);
      const nextConfig = updater(baseConfig as ChartConfig);
      const nextCharts = [...charts];
      nextCharts[listIndex] = { ...prev, config: nextConfig };
      form.setFieldsValue({ charts: nextCharts });
      form.setFieldValue(['charts', listIndex, 'config'], nextConfig);
      forceRender();
      onAfterPatch?.();
    },
    [form, listIndex, onAfterPatch],
  );

  const addToZone = useCallback(
    (zoneKey: FieldZoneKey, field: DatasetField, role: 'dimension' | 'measure') => {
      patchConfig((cfg) => {
        const zoneDef = zones.find((z) => z.key === zoneKey);
        if (!zoneDef || !zoneAcceptsField(zoneDef, field, role)) {
          return cfg;
        }

        if (zoneKey === 'measures') {
          const list = [...(cfg.measures ?? [])];
          if (list.some((m) => m.field_name === field.fieldName)) return cfg;
          list.push({
            field_name: field.fieldName,
            aggregation: defaultAggregation(field),
            alias: normalizeTableHeaderAlias(field.fieldName, field.displayName ?? field.fieldName),
          });
          return setZoneList(cfg, 'measures', list);
        }

        const existing = zoneList(cfg, zoneKey, chartType) as DimItem[];
        if (existing.some((d) => d.field_name === field.fieldName)) return cfg;
        if (fieldUsedInOtherZone(cfg, zoneKey, field.fieldName, chartType)) return cfg;
        const nextItem = {
          field_name: field.fieldName,
          display_name: normalizeTableHeaderAlias(
            field.fieldName,
            field.displayName ?? field.fieldName,
          ),
        };
        const list = isSingleDimensionSlot(chartType, zoneKey, cfg)
          ? [nextItem]
          : [...existing, nextItem];
        return setZoneList(cfg, zoneKey, list);
      });
    },
    [patchConfig, zones, chartType],
  );

  const onFieldClick = useCallback(
    (field: DatasetField, role: 'dimension' | 'measure') => {
      let zoneForResolve = activeZone;
      if (role === 'measure') {
        const dimZone = zones.find((z) => z.key === 'dimensions');
        const dimAcceptsMeasure =
          dimZone != null &&
          activeZone === 'dimensions' &&
          zoneAcceptsField(dimZone, field, role);
        if (dimAcceptsMeasure) {
          zoneForResolve = 'dimensions';
        } else {
          const measureZone = zones.find((z) => z.key === 'measures')?.key ?? null;
          if (measureZone) {
            zoneForResolve = measureZone;
            setActiveZone(measureZone);
          }
        }
      }
      const target = resolveTargetZone(zones, zoneForResolve, field, role);
      if (!target) return;
      addToZone(target, field, role);
    },
    [activeZone, zones, addToZone],
  );

  const handleZoneDrop = useCallback(
    (e: React.DragEvent, zoneKey: FieldZoneKey) => {
      e.preventDefault();
      e.stopPropagation();
      const payload = readFieldDragPayload(e.dataTransfer);
      if (!payload) return;
      const field = fieldByName.get(payload.fieldName);
      if (!field) return;
      setActiveZone(zoneKey);
      addToZone(zoneKey, field, payload.role);
    },
    [fieldByName, addToZone],
  );

  const removeFromZone = (zoneKey: FieldZoneKey, fieldName: string) => {
    patchConfig((cfg) => {
      const list = zoneList(cfg, zoneKey, chartType).filter((item) => item.field_name !== fieldName);
      return setZoneList(cfg, zoneKey, list);
    });
  };

  const updateMeasureAgg = (fieldName: string, aggregation: string) => {
    patchConfig((cfg) => {
      const list = [...(cfg.measures ?? [])];
      const idx = list.findIndex((m) => m.field_name === fieldName);
      if (idx < 0) return cfg;
      list[idx] = { ...list[idx], aggregation };
      return { ...cfg, measures: list };
    });
  };

  const updateDimensionGranularity = (
    zoneKey: FieldZoneKey,
    fieldName: string,
    dateGranularity: 'day' | 'month' | 'year' | undefined,
  ) => {
    patchConfig((cfg) => {
      const list = [...(zoneList(cfg, zoneKey, chartType) as DimItem[])];
      const idx = list.findIndex((d) => d.field_name === fieldName);
      if (idx < 0) return cfg;
      list[idx] = { ...list[idx], dateGranularity };
      return setZoneList(cfg, zoneKey, list);
    });
  };

  const updateDimensionDisplayName = (zoneKey: FieldZoneKey, fieldName: string, displayName: string) => {
    patchConfig((cfg) => {
      const list = [...(zoneList(cfg, zoneKey, chartType) as DimItem[])];
      const idx = list.findIndex((d) => d.field_name === fieldName);
      if (idx < 0) return cfg;
      const next = normalizeTableHeaderAlias(fieldName, displayName);
      list[idx] = { ...list[idx], display_name: next };
      return setZoneList(cfg, zoneKey, list);
    });
  };

  const updateMeasureAlias = (fieldName: string, alias: string) => {
    patchConfig((cfg) => {
      const list = [...(cfg.measures ?? [])];
      const idx = list.findIndex((m) => m.field_name === fieldName);
      if (idx < 0) return cfg;
      const next = normalizeTableHeaderAlias(fieldName, alias);
      list[idx] = { ...list[idx], alias: next };
      return { ...cfg, measures: list };
    });
  };

  const fieldChipStyle: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '2px 8px',
    background: '#f5f5f5',
    borderRadius: 4,
    border: '1px solid #e8e8e8',
  };

  const config =
    watchedConfig ??
    ((form.getFieldValue('charts') as ChartItem[])?.[listIndex]?.config as ChartConfig | undefined);

  if (!zones.length) return null;

  return (
    <div style={{ marginTop: 8, marginBottom: 12 }}>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        数据（拖拽字段到槽位，或点槽位后点字段）
      </Typography.Text>
      <Typography.Paragraph type="secondary" style={{ fontSize: 11, margin: '4px 0 0' }}>
        {chartType === 'table'
          ? '无度量=明细多列；配置度量=按维度分组汇总。'
          : null}
        字段芯片可编辑显示名称：表格为表头/导出列名，图表为图例、坐标轴与查询列别名。
      </Typography.Paragraph>

      <DatasetFieldPanel datasetId={datasetId} canEdit={canEdit} onFieldClick={onFieldClick} />

      <div style={{ marginTop: 8 }}>
        {zones.map((zone) => {
          const isMeasure = zone.key === 'measures';
          const rawItems = config ? zoneList(config, zone.key, chartType) : [];
          const items = isMeasure
            ? filledMeasures(rawItems as MeaItem[])
            : filledDims(rawItems as DimItem[]);
          const isActive = activeZone === zone.key;

          return (
            <div
              key={zone.key}
              role="button"
              tabIndex={0}
              style={{
                marginBottom: 8,
                padding: 8,
                borderRadius: 6,
                border: isActive ? '1px solid #1677ff' : '1px dashed #d9d9d9',
                background: isActive ? '#e6f4ff' : '#fff',
                cursor: 'pointer',
              }}
              onClick={() => setActiveZone(zone.key)}
              onKeyDown={(e) => e.key === 'Enter' && setActiveZone(zone.key)}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
              }}
              onDrop={(e) => handleZoneDrop(e, zone.key)}
            >
              <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                <Typography.Text strong style={{ fontSize: 12 }}>
                  {zone.label}
                </Typography.Text>
                {zone.hint && (
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                    {zone.hint}
                  </Typography.Text>
                )}
              </Space>
              <div style={{ marginTop: 6, minHeight: 28 }} onClick={(e) => e.stopPropagation()}>
                {items.length === 0 ? (
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                    拖拽字段到此处，或先点击本槽位再点左侧字段
                  </Typography.Text>
                ) : (
                  <Space size={[4, 6]} wrap align="start">
                    {isMeasure
                      ? (items as MeaItem[]).map((m) => {
                          const meta = fieldByName.get(m.field_name);
                          const aggOpts = aggregationOptions(meta);
                          const agg = aggOpts.some((o) => o.value === m.aggregation)
                            ? (m.aggregation ?? aggOpts[0].value)
                            : aggOpts[0].value;
                          return (
                          <div key={m.field_name} style={fieldChipStyle}>
                            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                              {m.field_name}
                            </Typography.Text>
                            <Input
                              size="small"
                              placeholder="显示名称"
                              value={m.alias ?? ''}
                              onChange={(e) => updateMeasureAlias(m.field_name, e.target.value)}
                              onBlur={onAfterPatch}
                              style={{ width: 96 }}
                            />
                            <Select
                              size="small"
                              variant="borderless"
                              style={{ width: 76 }}
                              value={agg}
                              options={aggOpts}
                              onChange={(v) => updateMeasureAgg(m.field_name, v)}
                            />
                            <Typography.Link
                              type="secondary"
                              style={{ fontSize: 11 }}
                              onClick={() => removeFromZone(zone.key, m.field_name)}
                            >
                              ×
                            </Typography.Link>
                          </div>
                          );
                        })
                      : (items as DimItem[]).map((d) => {
                          const meta = fieldByName.get(d.field_name);
                          const showGranularity = meta && isDateField(meta);
                          const gran = d.dateGranularity ?? 'day';
                          return (
                            <div key={d.field_name} style={fieldChipStyle}>
                              <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                                {d.field_name}
                              </Typography.Text>
                              <Input
                                size="small"
                                placeholder="显示名称"
                                value={d.display_name ?? ''}
                                onChange={(e) =>
                                  updateDimensionDisplayName(zone.key, d.field_name, e.target.value)
                                }
                                onBlur={onAfterPatch}
                                style={{ width: 96 }}
                              />
                              {showGranularity && (
                                <Select
                                  size="small"
                                  variant="borderless"
                                  style={{ width: 52 }}
                                  value={gran}
                                  options={[...DATE_GRANULARITY_OPTIONS]}
                                  onChange={(v) => updateDimensionGranularity(zone.key, d.field_name, v)}
                                />
                              )}
                              <Typography.Link
                                type="secondary"
                                style={{ fontSize: 11 }}
                                onClick={() => removeFromZone(zone.key, d.field_name)}
                              >
                                ×
                              </Typography.Link>
                            </div>
                          );
                        })}
                  </Space>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
