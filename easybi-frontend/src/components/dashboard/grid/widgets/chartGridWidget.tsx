import { Typography } from 'antd';
import ChartWidget from '../../../charts/ChartWidget';
import DrillBreadcrumb from '../../DrillBreadcrumb';
import DragCard from '../DragCard';
import { gridItemShellClass } from '../gridUtils';
import { cardHeaderStyle } from '../../../../utils/chartStyle';
import type { GridWidgetRenderContext } from '../gridWidgetContext';

export function renderChartGridWidget(ctx: GridWidgetRenderContext) {
  const w = ctx.widget;
  const chart = ctx.charts.find((c) => c.id === w.refId || c.widgetId === w.id);
  if (!chart) {
    return (
      <div key={w.id} className={gridItemShellClass(ctx.selected, ctx.editable)} style={{ height: '100%', width: '100%' }}>
        <DragCard
          widgetId={w.id}
          title="图表"
          border={ctx.border}
          themeConfig={ctx.themeConfig}
          editable={ctx.editable}
          onSelect={ctx.onSelectWidget}
        suppressClickSelect={ctx.suppressClickSelect}
          onOpenConfig={ctx.onOpenWidgetConfig}
        >
          <Typography.Text type="secondary">未绑定图表</Typography.Text>
        </DragCard>
      </div>
    );
  }

  const highlighted = ctx.linkageHighlight === chart.id && !ctx.selected;
  const cardBorder = ctx.selected
    ? `2px solid ${ctx.primaryColor}`
    : highlighted
      ? '2px solid #fa8c16'
      : '1px solid #f0f0f0';
  const isKpi = chart.chartType === 'kpi';

  return (
    <div key={w.id} className={gridItemShellClass(ctx.selected, ctx.editable)} style={{ height: '100%', width: '100%' }}>
      <DragCard
        widgetId={w.id}
        title={isKpi ? undefined : (chart.title ?? '图表')}
        border={cardBorder}
        themeConfig={ctx.themeConfig}
        editable={ctx.editable}
        bareInner={isKpi}
        className={isKpi ? 'dashboard-kpi-widget' : undefined}
        onSelect={ctx.onSelectWidget}
        suppressClickSelect={ctx.suppressClickSelect}
        onOpenConfig={ctx.onOpenWidgetConfig}
        headerStyles={isKpi ? undefined : cardHeaderStyle(chart.config.style?.titleAlign)}
        bodyStyle={isKpi ? { padding: 0, display: 'flex', flexDirection: 'column', minHeight: 0 } : undefined}
      >
        {isKpi ? (
          <div className="dashboard-widget-inner">
            <DrillBreadcrumb
              chartId={chart.id}
              chartTitle={chart.title}
              stack={ctx.drillStacks[chart.id] ?? []}
              onPop={(cid, depth) => ctx.onDrillPop?.(cid, depth)}
              onClear={(cid) => ctx.onDrillClear?.(cid)}
            />
            <div className="dashboard-widget-chart-area">
              <ChartWidget
                key={`${chart.id}-${chart.chartType}`}
                chart={chart}
                embedded
                showQueryMeta={ctx.editable}
                editable={ctx.editable}
                data={ctx.queryMap?.get(chart.id)}
                queryPending={ctx.queryPending}
                drillStack={ctx.drillStacks[chart.id] ?? []}
                onSliceClick={(fieldName, value) => ctx.onChartSliceClick?.(chart.id, fieldName, value)}
              />
            </div>
          </div>
        ) : (
          <>
            <DrillBreadcrumb
              chartId={chart.id}
              chartTitle={chart.title}
              stack={ctx.drillStacks[chart.id] ?? []}
              onPop={(cid, depth) => ctx.onDrillPop?.(cid, depth)}
              onClear={(cid) => ctx.onDrillClear?.(cid)}
            />
            <div className="dashboard-widget-chart-area dashboard-chart-interactive">
              <ChartWidget
                key={`${chart.id}-${chart.chartType}`}
                chart={chart}
                embedded
                showQueryMeta={ctx.editable}
                editable={ctx.editable}
                data={ctx.queryMap?.get(chart.id)}
                queryPending={ctx.queryPending}
                drillStack={ctx.drillStacks[chart.id] ?? []}
                onSliceClick={(fieldName, value) => ctx.onChartSliceClick?.(chart.id, fieldName, value)}
              />
            </div>
          </>
        )}
      </DragCard>
    </div>
  );
}
