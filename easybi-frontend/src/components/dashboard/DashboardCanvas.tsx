import GridLayout, { type Layout } from 'react-grid-layout/legacy';
import { useCallback, useMemo, useRef, useState } from 'react';
import DashboardFreeCanvas from './DashboardFreeCanvas';
import { isFreePositionMode } from '../../utils/layoutFree';
import {
  applyLayoutsToWidgets,
  gridCols,
  widgetsToLayouts,
} from '../../pages/dashboard/designer/layoutGrid';
import type { DashboardWidget } from '../../types/dashboard';
import type { DashboardCanvasSharedProps, DashboardGridOnlyProps } from './dashboardCanvasTypes';
import { themeToCssVars } from '../../utils/dashboardTheme';
import { renderDashboardGridWidget } from './grid/DashboardGridWidget';
import { buildGridWidgetRenderContext } from './grid/gridWidgetContext';
import GridSnapOverlay from './GridSnapOverlay';
import { useDashboardCanvasModel } from '../../hooks/useDashboardCanvasModel';
import { useComponentDropHandlers } from '../../hooks/useComponentDropHandlers';
import {
  gridGuideLinesToPixels,
  resolveGridRowHeight,
  snapLayoutItems,
  type SnapGuideLine,
} from '../../utils/dashboardLayoutUtils';
import { applySelectionLayoutDelta } from '../../utils/widgetSelectionDelta';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import './dashboard-grid.css';

const RESIZE_HANDLES_ALL = ['s', 'w', 'e', 'n', 'sw', 'nw', 'se', 'ne'] as const;

export type DashboardCanvasProps = DashboardCanvasSharedProps & DashboardGridOnlyProps;

/** 仪表盘画布统一入口：按 layout.positionMode 在栅格（RGL）与自由（pointer）引擎间切换。 */
export default function DashboardCanvas({
  layout,
  themeConfig,
  charts,
  queryMap,
  queryPending,
  width,
  editable = false,
  nested = false,
  selectedWidgetId,
  selectedWidgetIds = [],
  globalFilters = [],
  linkageHighlight,
  snapEnabled = true,
  showGridLines = false,
  layoutMode = 'desktop',
  dropContext,
  compactTypeOverride,
  onLayoutChange,
  onLayoutCommit,
  onSelectWidget,
  onOpenWidgetConfig,
  onComponentDrop,
  tabActiveKeys = {},
  onTabChange,
  onFilterChange,
  onChartSliceClick,
  onClearLinkage,
  drillStacks = {},
  onDrillPop,
  onDrillClear,
  onTabPaneLayoutChange,
  onTabPaneLayoutCommit,
  fieldValuesLoader,
  fieldValuesQueryKeyPrefix,
  filterQueryScope,
  rootLayout: rootLayoutProp,
}: DashboardCanvasProps) {
  const rootLayout = rootLayoutProp ?? layout;
  const containerRef = useRef<HTMLDivElement>(null);
  const prevWidgetsRef = useRef<DashboardWidget[]>([]);
  const [snapGuides, setSnapGuides] = useState<SnapGuideLine[]>([]);

  const { canvasWidgets, visibleWidgets, selectionSet } = useDashboardCanvasModel(layout, {
    nested,
    layoutMode,
    tabActiveKeys,
    selectedWidgetId,
    selectedWidgetIds,
  });

  const layouts = useMemo(
    () => widgetsToLayouts(visibleWidgets, charts),
    [visibleWidgets, charts],
  );

  const cols = gridCols(layout);
  const margin = layout.grid?.margin ?? [8, 8];
  const rowHeight = resolveGridRowHeight(layout, width);
  const primary = themeConfig?.primaryColor ?? '#1677ff';
  const compactType =
    compactTypeOverride !== undefined
      ? compactTypeOverride
      : (layout.grid?.compactType ?? 'vertical');
  const showLines = showGridLines || layout.grid?.showGridLines;

  const { dropHighlight, handleDragOver, handleDragLeave, handleDrop } = useComponentDropHandlers({
    editable,
    layout,
    containerRef,
    onComponentDrop,
    dropContext,
    cols,
    rowHeight,
    margin,
    gridWidth: width,
    canvasWidth: width,
  });

  const applyLayoutFromGrid = useCallback(
    (next: Layout, commit: boolean) => {
      if (!editable) return;
      let processed = next;
      if (editable && snapEnabled) {
        const snapped = snapLayoutItems(next, cols);
        processed = snapped.layout;
        if (!commit) {
          setSnapGuides(
            gridGuideLinesToPixels(snapped.guides, cols, rowHeight, margin, width, 8),
          );
        }
      } else if (!commit) {
        setSnapGuides([]);
      }

      const merged = applySelectionLayoutDelta({
        mode: 'grid',
        widgets: applyLayoutsToWidgets(processed, canvasWidgets),
        layoutDelta: processed,
        previousWidgets: prevWidgetsRef.current.length ? prevWidgetsRef.current : visibleWidgets,
        selectedIds: selectionSet,
      });

      if (commit) {
        setSnapGuides([]);
        prevWidgetsRef.current = merged;
        if (onLayoutCommit) onLayoutCommit(merged);
        else onLayoutChange?.(merged);
      } else {
        onLayoutChange?.(merged);
      }
    },
    [
      editable,
      snapEnabled,
      cols,
      canvasWidgets,
      visibleWidgets,
      selectionSet,
      rowHeight,
      margin,
      width,
      onLayoutChange,
      onLayoutCommit,
    ],
  );

  const handleLayoutChange = (next: Layout) => {
    if (!editable || !onLayoutChange) return;
    applyLayoutFromGrid(next, false);
  };

  const handleLayoutCommit = (next: Layout) => {
    if (!editable) return;
    applyLayoutFromGrid(next, true);
  };

  if (isFreePositionMode(layout)) {
    return (
      <DashboardFreeCanvas
        {...{
          layout,
          themeConfig,
          charts,
          queryMap,
          queryPending,
          width,
          editable,
          nested,
          selectedWidgetId,
          selectedWidgetIds,
          globalFilters,
          linkageHighlight,
          layoutMode,
          dropContext,
          onLayoutChange,
          onLayoutCommit,
          onSelectWidget,
          onOpenWidgetConfig,
          onComponentDrop,
          tabActiveKeys,
          onTabChange,
          onFilterChange,
          onChartSliceClick,
          onClearLinkage,
          drillStacks,
          onDrillPop,
          onDrillClear,
          onTabPaneLayoutChange,
          onTabPaneLayoutCommit,
          fieldValuesLoader,
          fieldValuesQueryKeyPrefix,
          filterQueryScope,
          rootLayout,
          snapEnabled,
          showGridLines: showLines,
        }}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={[
        editable ? 'dashboard-grid-editable' : undefined,
        showLines ? 'dashboard-grid-show-lines' : undefined,
        dropHighlight ? 'dashboard-grid-drop-target' : undefined,
        nested ? 'dashboard-grid-nested' : undefined,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        ...themeToCssVars(themeConfig ?? {}),
        background: nested ? 'transparent' : (layout.background ?? '#f5f5f5'),
        padding: 8,
        minHeight: nested ? 120 : 400,
        position: 'relative',
        ['--grid-cols' as string]: cols,
        ['--grid-row-height' as string]: `${rowHeight}px`,
        ['--grid-margin-x' as string]: `${margin[0]}px`,
        ['--grid-margin-y' as string]: `${margin[1]}px`,
      }}
      onClick={() => onClearLinkage?.()}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {showLines && editable && <div className="dashboard-grid-lines" aria-hidden />}
      <GridSnapOverlay guides={snapGuides} />
      <GridLayout
        className="layout"
        width={width}
        cols={cols}
        rowHeight={rowHeight}
        margin={margin}
        compactType={compactType}
        layout={layouts}
        isDraggable={editable}
        isResizable={editable}
        draggableHandle={editable ? '.dashboard-drag-handle' : undefined}
        draggableCancel={
          editable
            ? '.dashboard-widget-inner, .dashboard-widget-inner *, .dashboard-filter-interactive, .dashboard-filter-interactive *'
            : undefined
        }
        resizeHandles={editable ? [...RESIZE_HANDLES_ALL] : ['se']}
        onLayoutChange={handleLayoutChange}
        onDragStop={handleLayoutCommit}
        onResize={handleLayoutChange}
        onResizeStop={handleLayoutCommit}
      >
        {visibleWidgets.map((w) => {
          const selected = selectionSet.has(w.id);
          const border = selected ? `2px solid ${primary}` : '1px solid #f0f0f0';
          return renderDashboardGridWidget(
            buildGridWidgetRenderContext({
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
              selectedWidgetId,
              selectedWidgetIds,
              snapEnabled,
              showGridLines: showLines,
              nestedWidth: width - 16,
              onSelectWidget,
              onOpenWidgetConfig,
              onTabChange,
              onFilterChange,
              onChartSliceClick,
              onDrillPop,
              onDrillClear,
              onTabPaneLayoutChange,
              onTabPaneLayoutCommit,
              fieldValuesLoader,
              fieldValuesQueryKeyPrefix,
              filterQueryScope,
              layoutMode,
              rootLayout,
            }),
          );
        })}
      </GridLayout>
    </div>
  );
}
