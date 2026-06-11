import { Table, Typography } from 'antd';
import type { ColumnsType, TableProps } from 'antd/es/table';
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { applyMultiGroupRowSpan } from '../../utils/groupTableRows';
import {
  needsGroupedDefaultClientSort,
  sortGroupedTableRows,
  sortTableRows,
} from '../../utils/tableSort';
import type { TableSortConfig } from '../../types/chart';
import { isGroupedTableMode } from '../../utils/tableChartMode';
import { countFilledMeasures } from '../../utils/chartTypeRequirements';
import { canDrillDeeper, currentDrillDimension, isDrillEnabled } from '../../utils/drillDown';
import {
  buildGroupedTableColumnBindings,
  remapRowsToTableColumnBindings,
} from '../../utils/tableColumnBindings';
import { cellStyleByRules, getCellFormatRules } from '../../utils/conditionFormat';
import {
  formatTableQueryMetaSuffix,
  resolveDimColumn,
  resolveTableColumnKey,
} from '../../utils/tableColumns';
import { ChartViewShell, chartQueryExtra } from './chartViewShell';
import type { ChartViewProps } from './types';
import type { ChartType, ChartConfig } from '../../types/chart';

type RowRecord = Record<string, unknown> & { key?: number; _rowSpan?: Record<string, number> };

/** ant-table size="small" 表头近似高度，用于计算 tbody 可滚动区域 */
const TABLE_HEAD_HEIGHT = 39;
/** 列最小宽度：列总宽超出容器时出现横向滚动条 */
const TABLE_COL_MIN_WIDTH = 100;

function resolveDrillSliceTarget(
  config: ChartConfig,
  drillStack: ChartViewProps['drillStack'],
  grouped: boolean,
  groupDims: Array<{ field_name: string; display_name?: string }>,
  groupCols: string[],
  displayColumns: string[],
): { field: string; col: string } | null {
  const drillField =
    isDrillEnabled(config) && canDrillDeeper(config, drillStack ?? [])
      ? currentDrillDimension(config, drillStack ?? [])
      : null;
  if (drillField) {
    const idx = groupDims.findIndex((d) => d.field_name === drillField);
    if (idx >= 0 && groupCols[idx]) {
      return { field: drillField, col: groupCols[idx] };
    }
    const dim = groupDims.find((d) => d.field_name === drillField);
    const col = resolveDimColumn(displayColumns, dim) ?? drillField;
    return { field: drillField, col };
  }
  if (grouped) {
    const field = groupDims[0]?.field_name ?? '';
    const col = groupCols[0] ?? '';
    return field && col ? { field, col } : null;
  }
  const dim = config.dimensions?.[0];
  if (!dim?.field_name || !displayColumns.length) return null;
  const col = resolveDimColumn(displayColumns, dim);
  return col ? { field: dim.field_name, col } : null;
}

export default function TableChartView({
  chart,
  data,
  onSliceClick,
  embedded,
  showInlineTitle,
  showQueryMeta,
  queryPending,
  drillStack = [],
}: ChartViewProps) {
  const tableConfig = chart.config;
  const grouped = isGroupedTableMode(chart.config, chart.chartType as ChartType);
  const groupDims = tableConfig.dimensions ?? [];
  const tableMeasures = tableConfig.measures ?? [];
  const tableSort = chart.config.tableSort;
  const conditionFormat = getCellFormatRules(chart.config);
  const [headerSort, setHeaderSort] = useState<TableSortConfig | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [hostSize, setHostSize] = useState({ width: 0, height: 0 });

  const queryStamp = data
    ? `${data.queryTimeMs ?? 0}:${data.rowCount ?? data.rows?.length ?? 0}:${data.cacheHit ?? false}`
    : '';

  useEffect(() => {
    setHeaderSort(null);
  }, [chart.id, queryStamp]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const update = () => {
      setHostSize({ width: host.clientWidth, height: host.clientHeight });
    };
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(host);
    return () => ro?.disconnect();
  }, [queryStamp]);

  const columnBindings = useMemo(() => {
    if (!data || !grouped) return null;
    return buildGroupedTableColumnBindings(data.columns, groupDims, tableMeasures);
  }, [data, grouped, groupDims, tableMeasures]);

  const displayColumns = useMemo(() => {
    if (!data) return [];
    if (columnBindings) return columnBindings.map((b) => b.title);
    return data.columns;
  }, [data, columnBindings]);

  const tableScroll = useMemo(() => {
    const minTableWidth = displayColumns.length * TABLE_COL_MIN_WIDTH;
    if (!embedded) {
      return { x: minTableWidth > 0 ? minTableWidth : ('max-content' as const) };
    }
    const x =
      hostSize.width > 0
        ? Math.max(hostSize.width, minTableWidth)
        : minTableWidth > 0
          ? minTableWidth
          : ('max-content' as const);
    const y =
      hostSize.height > TABLE_HEAD_HEIGHT ? hostSize.height - TABLE_HEAD_HEIGHT : undefined;
    return { x, y };
  }, [embedded, hostSize, displayColumns.length]);

  const groupCols = useMemo(() => {
    if (!data || !grouped) return [];
    if (columnBindings) {
      return columnBindings.slice(0, groupDims.length).map((b) => b.title);
    }
    return groupDims
      .map((d) => resolveDimColumn(data.columns, d))
      .filter((c): c is string => !!c && data.columns.includes(c));
  }, [data, grouped, columnBindings, groupDims]);

  const columnContext = useMemo(
    () => ({
      displayColumns,
      dimensions: groupDims,
      measures: tableMeasures,
    }),
    [displayColumns, groupDims, tableMeasures],
  );

  const drillSlice = useMemo(
    () =>
      resolveDrillSliceTarget(
        chart.config,
        drillStack,
        grouped,
        groupDims,
        groupCols,
        displayColumns,
      ),
    [chart.config, drillStack, grouped, groupDims, groupCols, displayColumns],
  );

  /** 列头排序指示：含设计器 tableSort；默认排序由 SQL ORDER BY 保证 */
  const displaySort = useMemo((): TableSortConfig | null => {
    if (headerSort?.field) return headerSort;
    if (!tableSort?.field) return null;
    const key = resolveTableColumnKey(tableSort.field, displayColumns, columnContext);
    if (!key) return null;
    return { field: key, order: tableSort.order ?? 'asc' };
  }, [headerSort, tableSort, displayColumns, columnContext]);

  const rows = useMemo(() => {
    if (!data) return [];
    let source = data.rows as Record<string, unknown>[];
    if (columnBindings) {
      source = remapRowsToTableColumnBindings(source, columnBindings);
    }
    const clientSort = headerSort?.field
      ? headerSort
      : grouped
        ? needsGroupedDefaultClientSort(tableSort, groupCols, displayColumns, columnContext)
        : null;
    if (grouped && groupCols.length > 0) {
      const ordered = clientSort ? sortGroupedTableRows(source, groupCols, clientSort) : source;
      return applyMultiGroupRowSpan(ordered, groupCols, { preserveRowOrder: true }) as RowRecord[];
    }
    const ordered = clientSort ? sortTableRows(source, clientSort) : source;
    return ordered.map((r, i) => ({ key: i, ...r })) as RowRecord[];
  }, [data, headerSort, grouped, groupCols, columnBindings, tableSort, displayColumns, columnContext]);

  const handleTableChange: TableProps<RowRecord>['onChange'] = (_pag, _filt, sorter) => {
    const item = Array.isArray(sorter) ? sorter[0] : sorter;
    if (!item?.field || !item.order) {
      setHeaderSort(null);
      return;
    }
    setHeaderSort({
      field: String(item.field),
      order: item.order === 'descend' ? 'desc' : 'asc',
    });
  };

  const columns: ColumnsType<RowRecord> = useMemo(() => {
    if (!data) return [];
    const sortKey = displaySort?.field ?? null;
    return displayColumns.map((col) => ({
      title: col,
      dataIndex: col,
      width: TABLE_COL_MIN_WIDTH,
      ellipsis: true,
      sorter: { compare: () => 0 },
      sortDirections: ['ascend', 'descend'] as const,
      sortOrder:
        sortKey === col ? (displaySort?.order === 'desc' ? 'descend' : 'ascend') : undefined,
      onCell: (record) => {
        const span = grouped ? record._rowSpan?.[col] : undefined;
        const style = cellStyleByRules(record[col], col, conditionFormat, columnContext);
        const isDrillCol = drillSlice?.col === col;
        const cellStyle = {
          ...(style ?? {}),
          ...(isDrillCol && onSliceClick ? { cursor: 'pointer' as const } : {}),
        };
        return {
          ...(span !== undefined ? { rowSpan: span } : {}),
          ...(Object.keys(cellStyle).length ? { style: cellStyle } : {}),
          ...(isDrillCol && onSliceClick
            ? {
                onClick: (e: MouseEvent) => {
                  e.stopPropagation();
                  const v = record[col];
                  if (v != null && String(v) !== '') {
                    onSliceClick(drillSlice!.field, String(v));
                  }
                },
              }
            : {}),
        };
      },
    }));
  }, [data, displayColumns, displaySort, conditionFormat, columnContext, grouped, drillSlice, onSliceClick]);

  const sliceField = drillSlice?.field ?? '';
  const sliceCol = drillSlice?.col ?? '';
  const expectedMeasures = countFilledMeasures(tableMeasures);
  const actualMeasures = columnBindings
    ? Math.max(0, columnBindings.length - groupDims.length)
    : grouped && data
      ? Math.max(0, data.columns.length - groupDims.length)
      : 0;
  const measuresOutOfSync = grouped && expectedMeasures > 0 && actualMeasures < expectedMeasures;
  const loading = data === undefined && queryPending !== false;
  const awaitingMeasureColumns = measuresOutOfSync && queryPending !== false;

  const querySuffix =
    data && !data.error
      ? formatTableQueryMetaSuffix(data, { grouped, groupCols })
      : grouped && groupCols.length > 0
        ? `维度：${groupCols.join(' / ')}`
        : undefined;

  return (
    <ChartViewShell
      title={chart.title}
      titleAlign={chart.config.style?.titleAlign}
      showInlineTitle={showInlineTitle}
      embedded={embedded}
      loading={loading || awaitingMeasureColumns}
      extra={chartQueryExtra(data, showQueryMeta, querySuffix)}
    >
      {data && !measuresOutOfSync ? (
        <div ref={hostRef} className="dashboard-table-chart-host">
          <Table
            size="small"
            pagination={embedded ? false : { pageSize: grouped ? 15 : 10, hideOnSinglePage: true }}
            locale={{ emptyText: data.error ? '查询失败' : '暂无数据' }}
            dataSource={rows}
            columns={columns}
            onChange={handleTableChange}
            scroll={tableScroll}
            onRow={(record) => ({
              onClick: () => {
                if (!onSliceClick || !sliceCol || !sliceField) return;
                if (isDrillEnabled(chart.config) && canDrillDeeper(chart.config, drillStack)) return;
                const v = record[sliceCol];
                if (v != null && String(v) !== '') {
                  onSliceClick(sliceField, String(v));
                }
              },
              style: {
                cursor:
                  onSliceClick && sliceCol && !canDrillDeeper(chart.config, drillStack)
                    ? 'pointer'
                    : undefined,
              },
            })}
          />
        </div>
      ) : measuresOutOfSync && !loading ? (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          度量列未返回，请稍候或点击保存后刷新
        </Typography.Text>
      ) : !loading ? (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          暂无查询结果
        </Typography.Text>
      ) : null}
    </ChartViewShell>
  );
}
