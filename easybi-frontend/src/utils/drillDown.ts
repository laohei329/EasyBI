import type { DatasetField } from '../types/dataset';
import type { ChartConfig, ChartType } from '../types/chart';
import {
  asInteractionConfig,
  chartConfigFor,
  getChartFamily,
  isChartType,
  primaryDrillDimensionField,
  stripEmptyFieldBindings,
} from '../types/chart';
import { resolveChartDimensionDisplayName, stripLegacyOptionLabel } from './chartFieldDisplay';
import type { ChartFilterCondition } from '../types/chart';
import type { DrillStackEntry } from '../types/interaction';

/** 是否已配置且启用下钻 */
export function isDrillEnabled(config: Pick<ChartConfig, 'drillDown'>): boolean {
  return !!config.drillDown?.enabled && (config.drillDown.levels?.length ?? 0) > 0;
}

/** 是否还能继续下钻（切换下一层维度） */
export function canDrillDeeper(
  config: Pick<ChartConfig, 'drillDown'>,
  stack: DrillStackEntry[],
): boolean {
  const levels = config.drillDown?.levels;
  if (!isDrillEnabled(config) || !levels?.length) return false;
  return stack.length < levels.length - 1;
}

/** 当前应展示的维度（由下钻深度决定） */
export function currentDrillDimension(config: ChartConfig, stack: DrillStackEntry[]): string | null {
  const levels = config.drillDown?.levels;
  if (!levels?.length) return primaryDrillDimensionField(config)?.field_name ?? null;
  const idx = Math.min(stack.length, levels.length - 1);
  return levels[idx]?.field_name ?? null;
}

export function drillStackToFilters(stack: DrillStackEntry[]): ChartFilterCondition[] {
  return stack.map((s) => ({
    field_name: s.fieldName,
    op: 'eq' as const,
    value: s.value,
  }));
}

/** 维度槽位变更时，同步下钻路径首层，避免仍按旧维度查询 */
export function syncDrillWithDimensions(config: ChartConfig): ChartConfig {
  const interaction = asInteractionConfig(config);
  const drill = interaction?.drillDown ?? config.drillDown;
  if (!drill?.enabled) return config;

  const dim = primaryDrillDimensionField(config);
  if (!dim?.field_name?.trim()) return config;

  const levels = drill.levels ?? [];
  if (levels.length === 0) {
    return {
      ...config,
      drillDown: {
        ...drill,
        levels: [{ field_name: dim.field_name }],
      },
    };
  }

  if (levels[0].field_name === dim.field_name) return config;

  const tail = levels.slice(1).filter((l) => l.field_name !== dim.field_name);
  return {
    ...config,
    drillDown: {
      ...drill,
      levels: [{ field_name: dim.field_name }, ...tail],
    },
  };
}

/** @deprecated 使用 resolveChartDimensionDisplayName；levels 仅存 field_name */
export function resolveDrillLevelDisplayName(
  base: ChartConfig,
  level: { field_name: string; display_name?: string },
): string {
  const field = level.field_name.trim();
  const legacy = stripLegacyOptionLabel(field, level.display_name);
  if (legacy && legacy !== field) {
    const fromSlot = resolveChartDimensionDisplayName(base, field);
    if (fromSlot !== field) return fromSlot;
    return legacy;
  }
  return resolveChartDimensionDisplayName(base, field);
}

/** 生成带下钻维度与过滤条件的查询用 ChartConfig */
export function applyDrillToChartConfig(
  base: ChartConfig,
  stack: DrillStackEntry[],
  datasetFields?: DatasetField[],
): ChartConfig {
  if (!isDrillEnabled(base)) return base;
  if (!asInteractionConfig(base)) return base;

  const drillFilters = drillStackToFilters(stack);
  const mergedFilters = [...(base.filters ?? [])];
  for (const f of drillFilters) {
    if (!mergedFilters.some((x) => x.field_name === f.field_name)) {
      mergedFilters.push(f);
    }
  }

  if (stack.length === 0) {
    return stripEmptyFieldBindings({
      ...base,
      measures: base.measures,
      filters: mergedFilters.length ? mergedFilters : base.filters,
    });
  }

  const levels = base.drillDown!.levels!;
  const idx = Math.min(stack.length, levels.length - 1);
  const level = levels[idx];
  const family = getChartFamily(base.chartType);

  if (family === 'pivot' || family === 'heatmap') {
    return stripEmptyFieldBindings({
      ...base,
      filters: mergedFilters.length ? mergedFilters : base.filters,
    });
  }

  const nextDimensions = [
    {
      field_name: level.field_name,
      display_name: resolveChartDimensionDisplayName(base, level.field_name, datasetFields),
    },
  ];
  return stripEmptyFieldBindings({
    ...base,
    dimensions: nextDimensions,
    measures: base.measures,
    filters: mergedFilters.length ? mergedFilters : base.filters,
  });
}

export function formatDrillBreadcrumb(stack: DrillStackEntry[]): string {
  if (!stack.length) return '';
  return stack.map((s) => `${s.label ?? s.fieldName}=${s.value}`).join(' › ');
}

/** 类型收窄：仅交互类图表可配置下钻/跳转 */
export function narrowDrillHost(config: ChartConfig) {
  return asInteractionConfig(config);
}

/** KPI 同环比校验用 */
export function readKpiCompareConfig(config: ChartConfig) {
  return isChartType(config, 'kpi') ? chartConfigFor(config, 'kpi').kpiCompare : undefined;
}

/** 组合图系列绑定校验用 */
export function readComboSeriesBindings(config: ChartConfig) {
  return isChartType(config, 'combo') ? chartConfigFor(config, 'combo').comboSeries : undefined;
}
