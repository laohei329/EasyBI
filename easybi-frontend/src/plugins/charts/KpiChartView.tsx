import { Typography } from 'antd';
import { asKpiConfig } from '../../types/chart';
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
  const compareDisplay =
    compareRaw != null && !Number.isNaN(compareRaw) ? formatKpiValue(compareRaw) : null;

  const compareNode =
    compareEnabled && compareRate != null && !Number.isNaN(compareRate) ? (
      <div className="kpi-chart__compare-block">
        <div
          className={`kpi-chart__compare ${
            compareRate > 0
              ? 'kpi-chart__compare--up'
              : compareRate < 0
                ? 'kpi-chart__compare--down'
                : 'kpi-chart__compare--neutral'
          }`}
        >
          <span className="kpi-chart__compare-arrow">{compareRate > 0 ? '↑' : compareRate < 0 ? '↓' : '—'}</span>
          <span>
            {compareLabel} {Math.abs(compareRate).toFixed(1)}%
          </span>
        </div>
        {compareDisplay ? (
          <div className="kpi-chart__compare-detail">
            上期 {compareDisplay}
            {periodLabels ? `（${periodLabels.comparePeriodLabel}）` : null}
          </div>
        ) : null}
        {periodLabels ? (
          <div className="kpi-chart__compare-range">{periodLabels.rangeDescription}</div>
        ) : null}
      </div>
    ) : compareEnabled ? (
      <div className="kpi-chart__compare-block">
        <div className="kpi-chart__compare kpi-chart__compare--placeholder">{compareLabel}数据暂无</div>
        {periodLabels ? (
          <div className="kpi-chart__compare-range">{periodLabels.rangeDescription}</div>
        ) : null}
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
      <div className="kpi-chart">
        {showIntegratedHeader ? (
          <div
            className={`kpi-chart__header${editable ? ' dashboard-drag-handle' : ''}`}
            title={editable ? '拖拽移动' : undefined}
          >
            <span className="kpi-chart__label">{headerLabel}</span>
            {queryMeta ? <span className="kpi-chart__meta">{queryMeta}</span> : null}
          </div>
        ) : null}
        <div className="kpi-chart__value">{valueDisplay}</div>
        {compareEnabled && periodLabels && compareRate == null ? (
          <div className="kpi-chart__current-period">本期 {periodLabels.currentPeriodLabel}</div>
        ) : null}
        {compareNode}
      </div>
      {!embedded && showQueryMeta && data ? (
        <Typography.Text type="secondary">{queryMetaLabel(data)}</Typography.Text>
      ) : null}
    </ChartViewShell>
  );
}
