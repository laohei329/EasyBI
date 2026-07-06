import { useMemo } from 'react';
import type { DashboardWidget } from '../../types/dashboard';
import DashboardCanvas from './DashboardCanvas';
import type { GridWidgetRenderContext } from './grid/gridWidgetContext';

interface Props {
  tabWidgetId: string;
  tabKey: string;
  widgets: DashboardWidget[];
  ctx: GridWidgetRenderContext;
  onLayoutChange: (widgets: DashboardWidget[]) => void;
  onLayoutCommit: (widgets: DashboardWidget[]) => void;
}

/** Tab 页签内嵌子画布 */
export default function TabPaneGrid({
  tabWidgetId,
  tabKey,
  widgets,
  ctx,
  onLayoutChange,
  onLayoutCommit,
}: Props) {
  const nestedLayout = useMemo(
    () => ({
      grid: ctx.layout.grid,
      background: 'transparent',
      positionMode: ctx.layout.positionMode,
      widgets,
    }),
    [ctx.layout.grid, ctx.layout.positionMode, widgets],
  );

  return (
    <div className="dashboard-tab-pane-grid" style={{ minHeight: 120, marginTop: 4 }}>
      <DashboardCanvas
        layout={nestedLayout}
        themeConfig={ctx.themeConfig}
        charts={ctx.charts}
        queryMap={ctx.queryMap}
        queryPending={ctx.queryPending}
        width={Math.max(280, ctx.nestedWidth ?? 400)}
        editable={ctx.editable}
        selectedWidgetId={ctx.selectedWidgetId}
        selectedWidgetIds={ctx.selectedWidgetIds}
        globalFilters={ctx.globalFilters}
        linkageHighlight={ctx.linkageHighlight}
        tabActiveKeys={ctx.tabActiveKeys}
        snapEnabled={ctx.snapEnabled}
        showGridLines={ctx.showGridLines}
        dropContext={{ tabWidgetId, tabKey }}
        onSelectWidget={ctx.onSelectWidget}
        onOpenWidgetConfig={ctx.onOpenWidgetConfig}
        onTabChange={ctx.onTabChange}
        onFilterChange={ctx.onFilterChange}
        onLayoutChange={onLayoutChange}
        onLayoutCommit={onLayoutCommit}
        onChartSliceClick={ctx.onChartSliceClick}
        drillStacks={ctx.drillStacks}
        onDrillPop={ctx.onDrillPop}
        onDrillClear={ctx.onDrillClear}
        fieldValuesLoader={ctx.fieldValuesLoader}
        fieldValuesQueryKeyPrefix={ctx.fieldValuesQueryKeyPrefix}
        filterQueryScope={ctx.filterQueryScope}
        layoutMode={ctx.layoutMode}
        rootLayout={ctx.rootLayout}
        compactTypeOverride={null}
        nested
      />
    </div>
  );
}
