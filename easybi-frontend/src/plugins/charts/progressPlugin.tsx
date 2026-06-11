import { Progress, Typography } from 'antd';
import { asProgressConfig } from '../../types/chart';
import type { ChartPlugin } from './types';
import type { ChartQueryResult } from '../../types/chart';
import { ChartViewShell, chartQueryExtra } from './chartViewShell';

function readValue(data: ChartQueryResult): number {
  const col = data.columns[0];
  const raw = data.rows[0]?.[col] ?? data.rows[0]?.value ?? 0;
  return Number(raw);
}

export const progressPlugin: ChartPlugin<'progress'> = {
  type: 'progress',
  label: '进度条',
  editor: {
    showDimensions: false,
    showMeasures: true,
    showChartStyle: false,
    showInteraction: false,
    showLinkage: false,
  },
  defaultConfig: () => ({
    chartType: 'progress',
    dimensions: [],
    measures: [{ field_name: '', aggregation: 'sum', alias: '' }],
    progress: { max: 100, showPercent: true },
  }),
  View: ({ chart, data, embedded, showInlineTitle, showQueryMeta }) => {
    const val = data ? readValue(data) : 0;
    const progressCfg = asProgressConfig(chart.config);
    const p = progressCfg?.progress ?? {};
    const max = p.max && p.max > 0 ? p.max : 100;
    const percent = data ? Math.min(100, Math.round((val / max) * 100)) : 0;

    return (
      <ChartViewShell
        title={chart.title}
        titleAlign={chart.config.style?.titleAlign}
        showInlineTitle={showInlineTitle}
        embedded={embedded}
        loading={!data}
        extra={chartQueryExtra(data, showQueryMeta)}
      >
        {data ? (
          <>
            <Progress
              percent={percent}
              showInfo={p.showPercent !== false}
              status={percent >= 100 ? 'success' : 'active'}
            />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {val} / {max}
            </Typography.Text>
          </>
        ) : null}
      </ChartViewShell>
    );
  },
};
