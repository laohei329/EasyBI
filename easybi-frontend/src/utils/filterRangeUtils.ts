import type { FilterConfig } from '../types/dashboard';

export function isRangeFilter(cfg: FilterConfig): boolean {
  return (cfg.filterType ?? 'select') === 'range';
}

export function isDateRangeFilter(cfg: FilterConfig): boolean {
  return (cfg.filterType ?? 'select') === 'dateRange';
}

export function isSliderRange(cfg: FilterConfig): boolean {
  return resolveRangeVariant(cfg) === 'slider';
}

export function resolveRangeVariant(cfg: FilterConfig): 'input' | 'slider' {
  return cfg.rangeVariant ?? 'input';
}

export function resolveRangeBounds(cfg: FilterConfig): { min: number; max: number; step?: number } {
  const min = cfg.rangeMin ?? 0;
  const max = cfg.rangeMax ?? 100;
  const step = cfg.rangeStep;
  return step != null ? { min, max, step } : { min, max };
}

/** UI 渲染用：step 默认 1 */
export function resolveRangeBoundsWithStep(cfg: FilterConfig): { min: number; max: number; step: number } {
  const { min, max, step } = resolveRangeBounds(cfg);
  return { min, max, step: step ?? 1 };
}

/** 设计器表单：range 筛选字段归一 */
export function normalizeRangeFilterFields(
  rawType: string | undefined,
  values: {
    rangeVariant?: 'input' | 'slider';
    rangeMin?: number;
    rangeMax?: number;
    rangeStep?: number;
  },
): Pick<FilterConfig, 'filterType' | 'rangeVariant' | 'rangeMin' | 'rangeMax' | 'rangeStep'> | null {
  if (rawType !== 'range') return null;
  return {
    filterType: 'range',
    rangeVariant: values.rangeVariant ?? 'input',
    rangeMin: values.rangeMin != null ? Number(values.rangeMin) : undefined,
    rangeMax: values.rangeMax != null ? Number(values.rangeMax) : undefined,
    rangeStep: values.rangeStep != null ? Number(values.rangeStep) : undefined,
  };
}
