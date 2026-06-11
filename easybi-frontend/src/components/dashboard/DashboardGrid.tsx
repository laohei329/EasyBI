import GridLayout, { type Layout } from 'react-grid-layout/legacy';
import { useMemo } from 'react';
import { hiddenWidgetIdsByTab, isWidgetVisible } from '../../utils/tabVisibility';
import {
  applyLayoutsToWidgets,
  gridCols,
  gridRowHeight,
  widgetsToLayouts,
} from '../../pages/dashboard/designer/layoutGrid';
import type { DashboardThemeConfig, DashboardLayout, DashboardWidget } from '../../types/dashboard';
import type { ChartItem } from '../../types/dashboard';
import type { ChartQueryResult } from '../../types/chart';
import type { DrillStackEntry } from '../../types/interaction';
import type { GlobalFilterValue } from '../../stores/useDashboardStore';
import { themeToCssVars } from '../../utils/dashboardTheme';
import { renderDashboardGridWidget } from './grid/DashboardGridWidget';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import './dashboard-grid.css';

interface Props {
  layout: DashboardLayout;
  themeConfig?: DashboardThemeConfig;
  charts: ChartItem[];
  queryMap?: Map<string, ChartQueryResult>;
  queryPending?: boolean;
  width: number;
  editable?: boolean;
  selectedWidgetId?: string | null;
  globalFilters?: GlobalFilterValue[];
  linkageHighlight?: string | null;
  onLayoutChange?: (widgets: DashboardWidget[]) => void;
  onLayoutCommit?: (widgets: DashboardWidget[]) => void;
  onSelectWidget?: (widgetId: string | null) => void;
  onOpenWidgetConfig?: (widgetId: string) => void;
  tabActiveKeys?: Record<string, string>;
  onTabChange?: (tabWidgetId: string, tabKey: string) => void;
  onFilterChange?: (
    widgetId: string,
    fieldName: string,
    value: string,
    valueTo?: string,
    values?: string[],
  ) => void;
  onChartSliceClick?: (chartId: string, fieldName: string, value: string) => void;
  onClearLinkage?: () => void;
  drillStacks?: Record<string, DrillStackEntry[]>;
  onDrillPop?: (chartId: string, depth: number) => void;
  onDrillClear?: (chartId: string) => void;
}

export default function DashboardGrid({
  layout,
  themeConfig,
  charts,
  queryMap,
  queryPending,
  width,
  editable = false,
  selectedWidgetId,
  globalFilters = [],
  linkageHighlight,
  onLayoutChange,
  onLayoutCommit,
  onSelectWidget,
  onOpenWidgetConfig,
  tabActiveKeys = {},
  onTabChange,
  onFilterChange,
  onChartSliceClick,
  onClearLinkage,
  drillStacks = {},
  onDrillPop,
  onDrillClear,
}: Props) {
  const hiddenIds = useMemo(
    () => hiddenWidgetIdsByTab(layout, tabActiveKeys),
    [layout, tabActiveKeys],
  );

  const visibleWidgets = useMemo(
    () => layout.widgets.filter((w) => isWidgetVisible(w, hiddenIds)),
    [layout.widgets, hiddenIds],
  );

  const layouts = useMemo(() => widgetsToLayouts(visibleWidgets), [visibleWidgets]);

  const cols = gridCols(layout);
  const rowHeight = gridRowHeight(layout);
  const margin = layout.grid?.margin ?? [8, 8];
  const primary = themeConfig?.primaryColor ?? '#1677ff';

  const applyLayout = (next: Layout) => applyLayoutsToWidgets(next, layout.widgets);

  const handleLayoutChange = (next: Layout) => {
    if (!editable || !onLayoutChange) return;
    onLayoutChange(applyLayout(next));
  };

  const handleLayoutCommit = (next: Layout) => {
    if (!editable) return;
    const widgets = applyLayout(next);
    if (onLayoutCommit) {
      onLayoutCommit(widgets);
    } else {
      onLayoutChange?.(widgets);
    }
  };

  return (
    <div
      className={editable ? 'dashboard-grid-editable' : undefined}
      style={{
        ...themeToCssVars(themeConfig ?? {}),
        background: layout.background ?? '#f5f5f5',
        padding: 8,
        minHeight: 400,
      }}
      onClick={() => onClearLinkage?.()}
    >
      <GridLayout
        className="layout"
        width={width}
        cols={cols}
        rowHeight={rowHeight}
        margin={margin}
        compactType={layout.grid?.compactType ?? 'vertical'}
        layout={layouts}
        isDraggable={editable}
        isResizable={editable}
        draggableHandle={editable ? '.dashboard-drag-handle' : undefined}
        draggableCancel={
          editable
            ? '.dashboard-widget-inner, .dashboard-widget-inner *, .dashboard-filter-interactive, .dashboard-filter-interactive *'
            : undefined
        }
        resizeHandles={editable ? ['se', 's', 'e'] : ['se']}
        onLayoutChange={handleLayoutChange}
        onDragStop={handleLayoutCommit}
        onResize={handleLayoutChange}
        onResizeStop={handleLayoutCommit}
      >
        {visibleWidgets.map((w) => {
          const selected = selectedWidgetId === w.id;
          const border = selected ? `2px solid ${primary}` : '1px solid #f0f0f0';
          return renderDashboardGridWidget({
            widget: w,
            selected,
            editable,
            border,
            themeConfig,
            layout,
            charts,
            queryMap,
            queryPending,
            globalFilters,
            linkageHighlight,
            tabActiveKeys,
            drillStacks,
            primaryColor: primary,
            onSelectWidget,
            onOpenWidgetConfig,
            onTabChange,
            onFilterChange,
            onChartSliceClick,
            onDrillPop,
            onDrillClear,
          });
        })}
      </GridLayout>
    </div>
  );
}
