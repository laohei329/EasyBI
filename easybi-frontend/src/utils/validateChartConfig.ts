import type { ChartConfig, ChartType } from '../types/chart';
import { getChartFamily, isChartType } from '../types/chart';
import {
  countFilledDims,
  countFilledMeasures,
  getChartTypeRequirement,
} from './chartTypeRequirements';
import { readComboSeriesBindings, readKpiCompareConfig } from './drillDown';
import { isTableFamilyChartType, validateTableChartSlots } from './tableChartMode';

export interface ChartConfigValidationIssue {
  field: string;
  message: string;
}

export interface ValidateChartConfigOptions {
  datasetId?: string;
}

function checkSlot(
  label: string,
  count: number,
  min: number,
  max: number,
): ChartConfigValidationIssue | null {
  if (count < min) {
    return { field: label, message: `${label}至少需要 ${min} 个字段（当前 ${count}）` };
  }
  if (count > max) {
    return { field: label, message: `${label}最多 ${max} 个字段（当前 ${count}）` };
  }
  return null;
}

function validateFormatRules(
  config: ChartConfig,
  chartType: ChartType,
): ChartConfigValidationIssue[] {
  const issues: ChartConfigValidationIssue[] = [];
  const family = getChartFamily(chartType);
  for (const r of config.formatRules ?? []) {
    if (r.target !== 'cell' && r.target !== 'series') {
      issues.push({ field: 'formatRules', message: 'formatRules.target 必须为 cell 或 series' });
      break;
    }
    if (r.target === 'cell' && !isTableFamilyChartType(chartType)) {
      issues.push({ field: 'formatRules', message: 'cell 条件格式仅适用于表格' });
      break;
    }
    if (r.target === 'series' && family !== 'cartesian') {
      issues.push({ field: 'formatRules', message: 'series 条件格式仅适用于笛卡尔图' });
      break;
    }
    if (r.target === 'cell' && !r.field?.trim()) {
      issues.push({ field: 'formatRules', message: 'formatRules（cell）必须指定 field' });
      break;
    }
    if (r.op == null || r.value == null) {
      issues.push({ field: 'formatRules', message: 'formatRules 必须包含 op 与 value' });
      break;
    }
  }
  return issues;
}

/** 校验与 chartType 族/特性无关的配置键（normalize 前对原始 config 调用） */
export function validateForeignChartFields(
  config: ChartConfig,
  chartType: ChartType,
): ChartConfigValidationIssue[] {
  const family = getChartFamily(chartType);
  const issues: ChartConfigValidationIssue[] = [];

  if (chartType !== 'bar' && config.barStyle != null) {
    issues.push({ field: 'barStyle', message: 'barStyle 仅适用于柱状图' });
  }
  if (chartType !== 'pie' && config.pieStyle != null) {
    issues.push({ field: 'pieStyle', message: 'pieStyle 仅适用于饼图' });
  }
  if (chartType !== 'gauge' && config.gauge != null) {
    issues.push({ field: 'gauge', message: 'gauge 仅适用于仪表盘' });
  }
  if (chartType !== 'progress' && config.progress != null) {
    issues.push({ field: 'progress', message: 'progress 仅适用于进度图' });
  }
  if (chartType !== 'kpi' && config.kpiCompare != null) {
    issues.push({ field: 'kpiCompare', message: 'kpiCompare 仅适用于 KPI 图' });
  }
  if (chartType !== 'kpi' && config.kpiStyle != null) {
    issues.push({ field: 'kpiStyle', message: 'kpiStyle 仅适用于 KPI 图' });
  }
  if (chartType !== 'combo' && (config.comboSeries?.length ?? 0) > 0) {
    issues.push({ field: 'comboSeries', message: 'comboSeries 仅适用于组合图' });
  }

  if (family !== 'pivot') {
    if (countFilledDims(config.rows) > 0) {
      issues.push({ field: 'rows', message: 'rows 仅适用于透视表' });
    }
    if (countFilledDims(config.columns) > 0) {
      issues.push({ field: 'columns', message: 'columns 仅适用于透视表' });
    }
    if (config.pivotTotals != null) {
      issues.push({ field: 'pivotTotals', message: 'pivotTotals 仅适用于透视表' });
    }
  }

  if (family !== 'table' && config.tableSort != null) {
    issues.push({ field: 'tableSort', message: 'tableSort 仅适用于表格' });
  }

  if (family !== 'cartesian' && (config.markLines?.length ?? 0) > 0) {
    issues.push({ field: 'markLines', message: 'markLines 仅适用于笛卡尔图' });
  }

  if (
    family !== 'cartesian' &&
    family !== 'dim_single_metric' &&
    family !== 'heatmap' &&
    countFilledDims(config.series) > 0
  ) {
    issues.push({ field: 'series', message: 'series 槽位不适用于当前图表类型' });
  }

  if (
    family !== 'cartesian' &&
    family !== 'table' &&
    (config.formatRules?.length ?? 0) > 0
  ) {
    issues.push({ field: 'formatRules', message: '当前图表类型不支持条件格式' });
  }

  return issues;
}

function validateLegacyChartFields(config: ChartConfig): ChartConfigValidationIssue[] {
  const raw = config as ChartConfig & { conditionFormat?: unknown; chartSeriesFormat?: unknown };
  if (raw.conditionFormat != null || raw.chartSeriesFormat != null) {
    return [{
      field: 'conditionFormat',
      message: '请使用 formatRules，勿再保存 conditionFormat/chartSeriesFormat',
    }];
  }
  return [];
}

/** 设计器非阻断提示：normalize 前 foreign 字段（保存时仍会阻断） */
export function formatForeignChartFieldWarnings(
  config: ChartConfig,
  chartType: ChartType,
): string | null {
  const issues = validateForeignChartFields(config, chartType);
  return issues.length ? formatChartConfigIssues(issues) : null;
}

/** 按图表类型校验 config 槽位（设计器保存/预览前） */
export function validateChartConfig(
  config: ChartConfig,
  chartType: ChartType,
  options?: ValidateChartConfigOptions,
): ChartConfigValidationIssue[] {
  const req = getChartTypeRequirement(chartType);
  if (!req) return [{ field: 'chartType', message: `未知图表类型: ${chartType}` }];

  const issues: ChartConfigValidationIssue[] = [...validateLegacyChartFields(config)];

  if (!options?.datasetId?.trim()) {
    issues.push({ field: 'datasetId', message: '图表必须选择数据集' });
  }

  if (isTableFamilyChartType(chartType)) {
    issues.push(...validateTableChartSlots(config, chartType));
  } else {
    if (req.dimensions) {
      const issue = checkSlot(
        '维度',
        countFilledDims(config.dimensions),
        req.dimensions.min,
        req.dimensions.max,
      );
      if (issue) issues.push(issue);
    }

    if (req.series) {
      const issue = checkSlot('系列', countFilledDims(config.series), req.series.min, req.series.max);
      if (issue) issues.push(issue);
    }

    if (req.measures) {
      const issue = checkSlot(
        '度量',
        countFilledMeasures(config.measures),
        req.measures.min,
        req.measures.max,
      );
      if (issue) issues.push(issue);
    }

    if (req.rows) {
      const issue = checkSlot('行维度', countFilledDims(config.rows), req.rows.min, req.rows.max);
      if (issue) issues.push(issue);
    }

    if (req.columns) {
      const issue = checkSlot('列维度', countFilledDims(config.columns), req.columns.min, req.columns.max);
      if (issue) issues.push(issue);
    }
  }

  const kpiCompare = readKpiCompareConfig(config);
  if (isChartType(config, 'kpi') && kpiCompare?.enabled && !kpiCompare.dateField?.trim()) {
    issues.push({ field: 'kpiCompare.dateField', message: '开启同环比时必须配置日期字段' });
  }

  const comboSeries = readComboSeriesBindings(config);
  if (isChartType(config, 'combo') && comboSeries?.length) {
    const measureCount = countFilledMeasures(config.measures);
    for (const b of comboSeries) {
      if (b.measureIndex < 0 || b.measureIndex >= measureCount) {
        issues.push({
          field: 'comboSeries',
          message: `组合图系列度量序号 ${b.measureIndex} 超出范围（0～${measureCount - 1}）`,
        });
        break;
      }
    }
  }

  issues.push(...validateFormatRules(config, chartType));

  return issues;
}

export function formatChartConfigIssues(issues: ChartConfigValidationIssue[]): string {
  return issues.map((i) => i.message).join('；');
}
