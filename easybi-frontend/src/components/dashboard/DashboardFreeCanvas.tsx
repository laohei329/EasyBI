import { useCallback, useMemo, useRef } from 'react';
import { Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import type { DashboardCanvasSharedProps, DashboardGridOnlyProps } from './dashboardCanvasTypes';
import { themeToCssVars } from '../../utils/dashboardTheme';
import { renderDashboardGridWidget } from './grid/DashboardGridWidget';
import { buildGridWidgetRenderContext } from './grid/gridWidgetContext';
import { useDashboardCanvasModel } from '../../hooks/useDashboardCanvasModel';
import { useComponentDropHandlers } from '../../hooks/useComponentDropHandlers';
import {
  FREE_CANVAS_RESIZE_HANDLES,
  useFreeCanvasInteraction,
} from '../../hooks/useFreeCanvasInteraction';
import { computeFreeCanvasHeight } from '../../utils/layoutFree';
import GridSnapOverlay from './GridSnapOverlay';
import './dashboard-free.css';

type Props = DashboardCanvasSharedProps & Pick<DashboardGridOnlyProps, 'snapEnabled' | 'showGridLines'>;

export default function DashboardFreeCanvas({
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
  layoutMode = 'desktop',
  dropContext,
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
  snapEnabled = true,
  showGridLines = false,
}: Props) {
  const rootLayout = rootLayoutProp ?? layout;
  const containerRef = useRef<HTMLDivElement>(null);

  const designWidth = layout.grid?.designWidth ?? width;
  const scale = editable ? 1 : designWidth > 0 ? width / designWidth : 1;
  const canvasWidth = editable ? width : designWidth;
  const primary = themeConfig?.primaryColor ?? '#1677ff';

  const { visibleWidgets, selectionSet } = useDashboardCanvasModel(layout, {
    nested,
    layoutMode,
    tabActiveKeys,
    selectedWidgetId,
    selectedWidgetIds,
    ensureFreeRects: true,
    canvasWidth,
  });

  const chartByRef = useMemo(() => new Map(charts.map((c) => [c.id, c])), [charts]);

  const resolveChart = useCallback(
    (widget: { type: string; refId?: string }) =>
      widget.type === 'chart' && widget.refId ? chartByRef.get(widget.refId) : undefined,
    [chartByRef],
  );

  const {
    displayWidgets,
    interactingId,
    snapGuides,
    handleItemPointerDown,
    startResize,
    applyZOrder,
  } = useFreeCanvasInteraction({
    editable,
    layout,
    canvasWidth,
    snapEnabled,
    visibleWidgets,
    selectionSet,
    resolveChart,
    onLayoutChange,
    onLayoutCommit,
    onSelectWidget,
  });

  const { dropHighlight, handleDragOver, handleDragLeave, handleDrop } = useComponentDropHandlers({
    editable,
    layout,
    containerRef,
    onComponentDrop,
    dropContext,
    cols: 12,
    rowHeight: 40,
    margin: [8, 8],
    gridWidth: width,
    canvasWidth,
  });

  const canvasHeight = computeFreeCanvasHeight(displayWidgets, nested ? 120 : 400);

  const canvasNode = (
    <div
      ref={containerRef}
      className={[
        'dashboard-free-canvas',
        editable ? 'dashboard-free-canvas--editable' : '',
        nested ? 'dashboard-free-canvas--nested' : '',
        dropHighlight ? 'dashboard-free-canvas--drop-target' : '',
        showGridLines ? 'dashboard-free-canvas--pixel-grid' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        ...themeToCssVars(themeConfig ?? {}),
        background: nested ? 'transparent' : (layout.background ?? '#f5f5f5'),
        width: canvasWidth,
        height: canvasHeight,
        ['--dashboard-primary' as string]: primary,
      }}
      onClick={() => onClearLinkage?.()}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <GridSnapOverlay guides={snapGuides} />
      {displayWidgets.map((w) => {
        const free = w.free!;
        const selected = selectionSet.has(w.id);
        const border = selected ? `2px solid ${primary}` : '1px solid #f0f0f0';
        const zMenu: MenuProps = {
          items: [
            {
              key: 'front',
              label: '置于顶层',
              onClick: () => applyZOrder(w.id, 'front'),
            },
            {
              key: 'back',
              label: '置于底层',
              onClick: () => applyZOrder(w.id, 'back'),
            },
          ],
        };

        const itemNode = (
          <div
            className={[
              'dashboard-free-item',
              selected ? 'dashboard-free-item--selected' : '',
              interactingId === w.id ? 'dashboard-free-item--interacting' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{
              left: free.left,
              top: free.top,
              width: free.width,
              height: free.height,
              zIndex: free.zIndex ?? (selected ? 100 : 1),
            }}
            onPointerDown={(e) => {
              const target = e.target as HTMLElement;
              if (
                target.closest(
                  '.dashboard-free-item__resize-handle, .dashboard-filter-interactive, .dashboard-drill-interactive, .dashboard-chart-interactive, .dashboard-tab-interactive',
                )
              ) {
                return;
              }
              handleItemPointerDown(w.id, e);
            }}
          >
            <div className="dashboard-free-item__body">
              {renderDashboardGridWidget(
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
                  snapEnabled: false,
                  showGridLines: false,
                  suppressClickSelect: true,
                  nestedWidth: canvasWidth - 16,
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
              )}
            </div>
            {editable
              ? FREE_CANVAS_RESIZE_HANDLES.map((dir) => (
                  <div
                    key={dir}
                    className={`dashboard-free-item__resize-handle dashboard-free-item__resize-handle--${dir}`}
                    onPointerDown={(e) => startResize(w.id, dir, e)}
                  />
                ))
              : null}
          </div>
        );

        if (editable) {
          return (
            <Dropdown key={w.id} menu={zMenu} trigger={['contextMenu']}>
              {itemNode}
            </Dropdown>
          );
        }
        return itemNode;
      })}
    </div>
  );

  if (scale !== 1) {
    return (
      <div
        className="dashboard-free-scale-wrap"
        style={{ width, height: canvasHeight * scale }}
      >
        <div className="dashboard-free-scale-inner" style={{ transform: `scale(${scale})` }}>
          {canvasNode}
        </div>
      </div>
    );
  }

  return canvasNode;
}
