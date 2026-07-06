import type { NavigateFunction } from 'react-router-dom';
import type { ChartItem } from '../types/dashboard';
import type { ChartConfig } from '../types/chart';
import type { DatasetField } from '../types/dataset';
import type { DrillStackEntry } from '../types/interaction';
import type { LinkageFilterState } from '../stores/useDashboardStore';
import { asInteractionConfig } from '../types/chart';
import { countFilledMeasures } from './chartTypeRequirements';
import {
  applyDrillToChartConfig,
  canDrillDeeper,
  isDrillEnabled,
} from './drillDown';
import { executeJump, isJumpEnabled } from './jumpNavigation';

export interface ChartClickContext {
  navigate?: NavigateFunction;
  setDrillStack: (
    chartId: string,
    stackOrUpdater: DrillStackEntry[] | ((prev: DrillStackEntry[]) => DrillStackEntry[]),
  ) => void;
  setLinkageFilter: (filter: LinkageFilterState | null) => void;
  clearLinkage: () => void;
}

export function handleChartSliceClick(
  chart: ChartItem,
  fieldName: string,
  value: string,
  ctx: ChartClickContext,
): boolean {
  if (!value?.trim()) {
    ctx.clearLinkage();
    return false;
  }

  const interaction = asInteractionConfig(chart.config);
  if (!interaction) {
    ctx.setLinkageFilter({ sourceChartId: chart.id, fieldName, value });
    return false;
  }

  if (isJumpEnabled(interaction) && ctx.navigate) {
    executeJump(interaction.jump!, fieldName, value, ctx.navigate);
    return true;
  }

  const drillCfg = chart.config;
  if (isDrillEnabled(drillCfg)) {
    let drilled = false;
    ctx.setDrillStack(chart.id, (prev) => {
      if (!canDrillDeeper(drillCfg, prev)) {
        return prev;
      }
      const levels = drillCfg.drillDown?.levels ?? interaction?.drillDown?.levels ?? [];
      const dimField = levels[prev.length]?.field_name ?? fieldName;
      drilled = true;
      return [...prev, { fieldName: dimField, value, label: value }];
    });
    if (drilled) {
      ctx.clearLinkage();
      return false;
    }
  }

  ctx.setLinkageFilter({ sourceChartId: chart.id, fieldName, value });
  return false;
}

export function mergeDrillConfigOverrides(
  charts: ChartItem[],
  drillStacks: Record<string, DrillStackEntry[]>,
  baseOverrides?: Record<string, ChartConfig>,
  datasetFieldsByDatasetId?: Record<string, DatasetField[]>,
): Record<string, ChartConfig> {
  const out = { ...baseOverrides };
  for (const c of charts) {
    if (!c.datasetId) continue;
    let base = baseOverrides?.[c.id] ?? c.config;
    if (
      countFilledMeasures(base.measures) === 0 &&
      countFilledMeasures(c.config?.measures) > 0
    ) {
      base = { ...base, measures: c.config!.measures };
    }
    if (isDrillEnabled(base) || (drillStacks[c.id]?.length ?? 0) > 0) {
      out[c.id] = applyDrillToChartConfig(
        base,
        drillStacks[c.id] ?? [],
        c.datasetId ? datasetFieldsByDatasetId?.[c.datasetId] : undefined,
      );
    } else if (!out[c.id]) {
      out[c.id] = base;
    }
  }
  return out;
}
