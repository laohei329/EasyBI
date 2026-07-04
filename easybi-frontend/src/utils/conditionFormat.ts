import type { CSSProperties } from 'react';
import type { ChartConfig, ConditionFormatRule, FormatRule } from '../types/chart';
import { getChartFamily } from '../types/chart';
import { resolveTableColumnKey } from './tableColumns';

function normalizeFormatRules(config: ChartConfig): FormatRule[] {
  return config.formatRules ?? [];
}

function isCellFormatFamily(chartType: ChartConfig['chartType']): boolean {
  return getChartFamily(chartType) === 'table';
}

function isSeriesFormatFamily(chartType: ChartConfig['chartType']): boolean {
  return getChartFamily(chartType) === 'cartesian';
}

function toNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function matchFormatRule(value: unknown, rule: Pick<FormatRule, 'op' | 'value'>): boolean {
  const num = toNumber(value);
  if (num == null) return false;
  switch (rule.op) {
    case 'gt':
      return num > rule.value;
    case 'gte':
      return num >= rule.value;
    case 'lt':
      return num < rule.value;
    case 'lte':
      return num <= rule.value;
    case 'eq':
      return num === rule.value;
    default:
      return false;
  }
}

export function getCellFormatRules(config: ChartConfig): FormatRule[] {
  if (!isCellFormatFamily(config.chartType)) return [];
  return normalizeFormatRules(config).filter((r) => r.target === 'cell');
}

export function getSeriesFormatRules(config: ChartConfig): FormatRule[] {
  if (!isSeriesFormatFamily(config.chartType)) return [];
  return normalizeFormatRules(config).filter((r) => r.target === 'series');
}

export interface CellFormatColumnContext {
  displayColumns: string[];
  dimensions?: Array<{ field_name: string; display_name?: string }>;
  measures?: Array<{ field_name: string; alias?: string }>;
}

/** 返回首个匹配规则的内联样式（表格单元格） */
export function cellStyleByRules(
  value: unknown,
  columnTitle: string,
  rules: FormatRule[] | ConditionFormatRule[] | undefined,
  columnContext?: CellFormatColumnContext,
): CSSProperties | undefined {
  const normalized: FormatRule[] =
    rules?.length && 'target' in (rules[0] as FormatRule)
      ? (rules as FormatRule[]).filter((r) => r.target === 'cell')
      : (rules as ConditionFormatRule[] | undefined)?.map((r) => ({
          target: 'cell' as const,
          field: r.field,
          op: r.op,
          value: r.value,
          color: r.color,
          background: r.background,
        })) ?? [];

  if (!normalized.length) return undefined;
  for (const rule of normalized) {
    if (!rule.field) continue;
    const ruleColumn = columnContext
      ? resolveTableColumnKey(rule.field, columnContext.displayColumns, columnContext) ?? rule.field
      : rule.field;
    if (ruleColumn !== columnTitle) continue;
    if (!matchFormatRule(value, rule)) continue;
    const style: CSSProperties = {};
    if (rule.color) style.color = rule.color;
    if (rule.background) style.background = rule.background;
    return style;
  }
  return undefined;
}
