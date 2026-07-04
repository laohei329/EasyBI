import type { CSSProperties } from 'react';
import { Typography } from 'antd';
import { asKpiConfig } from '../../types/chart';
import type { KpiStyleConfig } from '../../types/chart';
import {
  buildKpiComparePeriodLabels,
  readKpiCompareRate,
} from '../../utils/kpiCompare';
import { measureSeriesName } from './chartDataHelpers';
import { ChartViewShell, chartQueryExtra, queryMetaLabel } from './chartViewShell';
import type { ChartViewProps } from './types';
import './kpi-chart.css';

function formatKpiValue(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const hasFraction = Math.abs(value % 1) > 1e-9;
  return new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);
}

function resolveHeaderLabel(chartTitle: string | undefined, measureLabel: string): string {
  const title = chartTitle?.trim();
  if (title) return title;
  const measure = measureLabel.trim();
  return measure && measure !== '数值' ? measure : '指标';
}

function resolveKpiStyle(style?: KpiStyleConfig) {
  const template = style?.template ?? 'main-sub-1';
  const fixedValueFontSize = style?.fixedValueFontSize !== false;
  const valueFontSize = style?.valueFontSize ?? 32;
  const padding = style?.padding ?? 10;
  const align = style?.align ?? 'left';
  const compareFontSize = style?.compareFontSize ?? 13;
  const compareColorUp = style?.compareColorUp ?? '#cf1322';
  const compareColorDown = style?.compareColorDown ?? '#389e0d';
  const compareColorFlat = style?.compareColorFlat ?? 'rgba(0, 0, 0, 0.45)';
  return {
    template,
    fixedValueFontSize,
    valueFontSize,
    padding,
    align,
    compareFontSize,
    compareColorUp,
    compareColorDown,
    compareColorFlat,
  };
}

export default function KpiChartView({
  chart,
  data,
  embedded,
  showInlineTitle,
  showQueryMeta,
  editable,
}: ChartViewProps) {
  const kpiConfig = asKpiConfig(chart.config);
  const row = data?.rows?.[0];
  const val = row && data ? Number(row.value ?? row[data.columns[0]] ?? 0) : 0;
  const compareEnabled = kpiConfig?.kpiCompare?.enabled;
  const compareRaw = compareEnabled && row ? Number(row.compare_value ?? NaN) : null;
  const compareRate =
    compareRaw != null && !Number.isNaN(compareRaw) ? readKpiCompareRate(val, compareRaw) : null;
  const periodLabels = buildKpiComparePeriodLabels(kpiConfig?.kpiCompare);
  const compareLabel = periodLabels?.compareLabel ?? (kpiConfig?.kpiCompare?.type === 'mom' ? '环比' : '同比');
  const measureLabel = measureSeriesName(kpiConfig?.measures?.[0]);
  const headerLabel = resolveHeaderLabel(chart.title, measureLabel);
  const showIntegratedHeader = Boolean(embedded && !showInlineTitle);
  const queryMeta = chartQueryExtra(data, showQueryMeta);
  const valueDisplay = formatKpiValue(val);
  const periodTooltip = periodLabels?.rangeDescription;
  const {
    template,
    fixedValueFontSize,
    valueFontSize,
    padding,
    align,
    compareFontSize,
    compareColorUp,
    compareColorDown,
    compareColorFlat,
  } = resolveKpiStyle(kpiConfig?.kpiStyle);
  const compareTrend =
    compareRate != null && !Number.isNaN(compareRate)
      ? compareRate > 0
        ? 'up'
        : compareRate < 0
          ? 'down'
          : 'flat'
      : null;

  const compareRateDisplay =
    compareRate != null && !Number.isNaN(compareRate) ? Math.abs(compareRate).toFixed(1) : null;

  const chartStyle = {
    '--kpi-padding': `${padding}px`,
    '--kpi-value-font-size': `${valueFontSize}px`,
    '--kpi-compare-font-size': `${compareFontSize}px`,
    '--kpi-compare-color-up': compareColorUp,
    '--kpi-compare-color-down': compareColorDown,
    '--kpi-compare-color-flat': compareColorFlat,
  } as CSSProperties;

  const compareNode =
    compareEnabled && compareTrend && compareRateDisplay ? (
      <div className="kpi-chart__compare-block" title={periodTooltip}>
        <div className={`kpi-chart__compare kpi-chart__compare--${compareTrend}`}>
          <span className="kpi-chart__compare-label">{compareLabel}</span>
          <span className="kpi-chart__compare-arrow">
            {compareTrend === 'up' ? '↑' : compareTrend === 'down' ? '↓' : '—'}
          </span>
          <span className="kpi-chart__compare-rate">{compareRateDisplay}%</span>
        </div>
      </div>
    ) : compareEnabled ? (
      <div className="kpi-chart__compare-block" title={periodTooltip}>
        <div className="kpi-chart__compare kpi-chart__compare--placeholder">{compareLabel}数据暂无</div>
      </div>
    ) : null;

  return (
    <ChartViewShell
      title={chart.title}
      titleAlign={chart.config.style?.titleAlign}
      showInlineTitle={showInlineTitle}
      embedded={embedded}
      loading={!data}
      extra={showIntegratedHeader ? undefined : queryMeta}
    >
      <div
        className={[
          'kpi-chart',
          `kpi-chart--template-${template}`,
          compareEnabled ? 'kpi-chart--with-compare' : '',
          fixedValueFontSize ? 'kpi-chart--fixed-value' : '',
          `kpi-chart--align-${align}`,
        ]
          .filter(Boolean)
          .join(' ')}
        style={chartStyle}
      >
        {showIntegratedHeader ? (
          <div
            className={`kpi-chart__header${editable ? ' dashboard-drag-handle' : ''}`}
            title={editable ? '拖拽移动' : undefined}
          >
            <span className="kpi-chart__label">{headerLabel}</span>
            {queryMeta ? <span className="kpi-chart__meta">{queryMeta}</span> : null}
          </div>
        ) : null}
        <div className="kpi-chart__main">
          <div className="kpi-chart__value">{valueDisplay}</div>
        </div>
        {compareNode}
      </div>
      {!embedded && showQueryMeta && data ? (
        <Typography.Text type="secondary">{queryMetaLabel(data)}</Typography.Text>
      ) : null}
    </ChartViewShell>
  );
}
