import type { KpiCompareConfig } from '../types/chart';

export type KpiComparePeriod = 'day' | 'month' | 'year';

export function readKpiCompareRate(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || !previous) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function resolvePeriod(kpiCompare: KpiCompareConfig): KpiComparePeriod {
  const raw = kpiCompare.period;
  if (raw === 'day' || raw === 'year') return raw;
  return 'month';
}

function formatDayLabel(date: Date): string {
  return `${date.getFullYear()}年${pad2(date.getMonth() + 1)}月${pad2(date.getDate())}日`;
}

function formatMonthLabel(year: number, month: number): string {
  return `${year}年${pad2(month)}月`;
}

function formatYearLabel(year: number): string {
  return `${year}年`;
}

function shiftDays(date: Date, delta: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + delta);
  return next;
}

function shiftMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

export interface KpiComparePeriodLabels {
  compareLabel: string;
  currentPeriodLabel: string;
  comparePeriodLabel: string;
  rangeDescription: string;
}

/** 基于本地日期生成周期说明（与后端 CURDATE 可能存在时区差异） */
export function buildKpiComparePeriodLabels(
  kpiCompare: KpiCompareConfig | undefined,
  anchorDate: Date = new Date(),
): KpiComparePeriodLabels | null {
  if (!kpiCompare?.enabled) return null;

  const type = kpiCompare.type === 'mom' ? 'mom' : 'yoy';
  const period = resolvePeriod(kpiCompare);
  const compareLabel = type === 'mom' ? '环比' : '同比';
  const year = anchorDate.getFullYear();
  const month = anchorDate.getMonth() + 1;

  if (period === 'day') {
    const currentPeriodLabel = formatDayLabel(anchorDate);
    const compareDate =
      type === 'mom' ? shiftDays(anchorDate, -1) : new Date(year - 1, anchorDate.getMonth(), anchorDate.getDate());
    const comparePeriodLabel = formatDayLabel(compareDate);
    return {
      compareLabel,
      currentPeriodLabel,
      comparePeriodLabel,
      rangeDescription: `${currentPeriodLabel} vs ${comparePeriodLabel}`,
    };
  }

  if (period === 'year') {
    const currentPeriodLabel = formatYearLabel(year);
    const comparePeriodLabel = formatYearLabel(year - 1);
    return {
      compareLabel,
      currentPeriodLabel,
      comparePeriodLabel,
      rangeDescription: `${currentPeriodLabel} vs ${comparePeriodLabel}`,
    };
  }

  const currentPeriodLabel = formatMonthLabel(year, month);
  const comparePeriodLabel =
    type === 'mom'
      ? formatMonthLabel(shiftMonths(year, month, -1).year, shiftMonths(year, month, -1).month)
      : formatMonthLabel(year - 1, month);

  return {
    compareLabel,
    currentPeriodLabel,
    comparePeriodLabel,
    rangeDescription: `${currentPeriodLabel} vs ${comparePeriodLabel}`,
  };
}
