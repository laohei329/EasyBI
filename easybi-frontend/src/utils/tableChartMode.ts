import type { ChartConfig, ChartType } from '../types/chart';
import { getChartFamily } from '../types/chart';
import { countFilledDims, countFilledMeasures } from './chartTypeRequirements';

/** 表格是否处于分组汇总模式（有度量才算分组） */
export function isGroupedTableMode(
  config: Pick<ChartConfig, 'chartType' | 'measures' | 'dimensions'>,
  chartType?: ChartType,
): boolean {
  const type = chartType ?? config.chartType;
  if (!isTableFamilyChartType(type)) return false;
  return countFilledMeasures(config.measures) > 0;
}

export function isTableFamilyChartType(chartType: ChartType | undefined): boolean {
  return chartType != null && getChartFamily(chartType) === 'table';
}

export function isDetailTableMode(
  config: Pick<ChartConfig, 'chartType' | 'measures' | 'dimensions'>,
  chartType?: ChartType,
): boolean {
  const type = chartType ?? config.chartType;
  return isTableFamilyChartType(type) && !isGroupedTableMode(config, type);
}

export function tableDimensionLabel(
  config: Pick<ChartConfig, 'chartType' | 'measures' | 'dimensions'>,
  chartType?: ChartType,
): string {
  return isGroupedTableMode(config, chartType) ? '维度' : '显示列';
}

export function validateTableChartSlots(
  config: ChartConfig,
  chartType: ChartType,
): { field: string; message: string }[] {
  const issues: { field: string; message: string }[] = [];
  const dimCount = countFilledDims(config.dimensions);
  const measureCount = countFilledMeasures(config.measures);
  if (!isGroupedTableMode(config, chartType)) {
    if (dimCount < 1) {
      issues.push({ field: '显示列', message: '显示列至少需要 1 个字段（当前 0）' });
    }
    return issues;
  }
  if (dimCount < 1) {
    issues.push({ field: '维度', message: '维度至少需要 1 个字段（当前 0）' });
  }
  if (measureCount < 1) {
    issues.push({ field: '度量', message: '分组汇总至少需要 1 个度量（当前 0）' });
  }
  return issues;
}
