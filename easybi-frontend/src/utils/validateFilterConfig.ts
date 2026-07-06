import type { FilterConfig } from '../types/dashboard';
import { isRangeFilter, isSliderRange, resolveRangeBounds } from './filterRangeUtils';

export interface FilterConfigIssue {
  field: string;
  message: string;
}

/** 筛选器配置校验（设计器保存前） */
export function validateFilterConfig(config: FilterConfig): FilterConfigIssue[] {
  const issues: FilterConfigIssue[] = [];
  const filterType = config.filterType ?? 'select';

  if (!config.fieldName?.trim()) {
    issues.push({ field: 'fieldName', message: '筛选器必须绑定字段' });
  }
  if (!config.datasetId?.trim()) {
    issues.push({ field: 'datasetId', message: '筛选器必须选择数据集' });
  }

  if (isRangeFilter(config)) {
    if (filterType === 'range' && !config.rangeVariant) {
      issues.push({ field: 'rangeVariant', message: '数值区间必须选择展示方式' });
    }
    const { min, max, step } = resolveRangeBounds(config);
    if (min >= max) {
      issues.push({
        field: 'rangeMin',
        message: isSliderRange(config) ? '滑块最小值必须小于最大值' : '区间最小值必须小于最大值',
      });
    }
    if (step != null && step <= 0) {
      issues.push({ field: 'rangeStep', message: '区间步长必须大于 0' });
    }
  }

  if (filterType === 'tree' && config.treeParentField?.trim() === config.fieldName?.trim()) {
    issues.push({ field: 'treeParentField', message: '树形父级字段不能与绑定字段相同' });
  }

  if (filterType === 'numberRange' || filterType === 'slider') {
    issues.push({
      field: 'filterType',
      message: 'filterType numberRange/slider 已废弃，请使用 range 并设置 rangeVariant',
    });
  }

  return issues;
}

export function formatFilterConfigIssues(issues: FilterConfigIssue[]): string {
  return issues.map((i) => i.message).join('；');
}
