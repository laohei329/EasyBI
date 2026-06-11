import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent, within } from '@testing-library/react';
import TableChartView from './TableChartView';
import type { ChartItem } from '../../types/dashboard';
import type { ChartQueryResult } from '../../types/chart';

const onSliceClick = vi.fn();

function detailChart(overrides?: Partial<ChartItem>): ChartItem {
  return {
    id: 'c-table',
    widgetId: 'w1',
    title: '明细表',
    chartType: 'table',
    datasetId: 'ds-1',
    config: {
      chartType: 'table',
      dimensions: [
        { field_name: 'region', display_name: '地区' },
        { field_name: 'amount', display_name: '销售额' },
      ],
      measures: [],
      tableSort: { field: '销售额', order: 'asc' },
    },
    ...overrides,
  };
}

function groupedChart(): ChartItem {
  return {
    id: 'c-group',
    widgetId: 'w2',
    title: '分组表',
    chartType: 'table',
    datasetId: 'ds-1',
    config: {
      chartType: 'table',
      dimensions: [{ field_name: 'region', display_name: '地区' }],
      measures: [{ field_name: 'amount', aggregation: 'sum', alias: '销售额' }],
      tableSort: { field: '销售额', order: 'desc' },
    },
  };
}

function queryData(overrides?: Partial<ChartQueryResult>): ChartQueryResult {
  return {
    chartId: 'c-table',
    columns: ['地区', '销售额'],
    rows: [
      { 地区: '华北', 销售额: 200 },
      { 地区: '华东', 销售额: 100 },
      { 地区: '华南', 销售额: 150 },
    ],
    queryTimeMs: 12,
    cacheHit: false,
    rowCount: 3,
    rowLimit: 1000,
    truncated: false,
    ...overrides,
  };
}

vi.mock('antd', async () => {
  const actual = await vi.importActual<typeof import('antd')>('antd');
  return {
    ...actual,
    Table: ({
      dataSource,
      columns,
      onChange,
      onRow,
    }: {
      dataSource?: Record<string, unknown>[];
      columns?: Array<{ title: string; dataIndex: string; onCell?: (r: Record<string, unknown>) => object }>;
      onChange?: (
        pag: unknown,
        filt: unknown,
        sorter: { field?: string; order?: 'ascend' | 'descend' },
      ) => void;
      onRow?: (record: Record<string, unknown>) => { onClick?: () => void };
    }) => (
      <div data-testid="mock-table">
        {dataSource?.map((row, ri) => (
          <div key={ri} data-testid={`row-${ri}`} onClick={() => onRow?.(row).onClick?.()}>
            {columns?.map((col) => {
              const cell = col.onCell?.(row) ?? {};
              const rowSpan = (cell as { rowSpan?: number }).rowSpan;
              return (
                <span
                  key={col.dataIndex}
                  data-testid={`cell-${ri}-${col.dataIndex}`}
                  data-rowspan={rowSpan ?? 1}
                  onClick={(cell as { onClick?: (e: { stopPropagation: () => void }) => void }).onClick}
                >
                  {String(row[col.dataIndex] ?? '')}
                </span>
              );
            })}
          </div>
        ))}
        <button
          type="button"
          data-testid="sort-desc"
          onClick={() =>
            onChange?.(null, null, { field: '销售额', order: 'descend' })
          }
        >
          sort
        </button>
      </div>
    ),
  };
});

describe('TableChartView', () => {
  afterEach(() => {
    cleanup();
    onSliceClick.mockClear();
  });

  it('preserves SQL row order when default tableSort is configured', () => {
    render(
      <TableChartView
        chart={detailChart()}
        data={queryData({
          rows: [
            { 地区: '华北', 销售额: 200 },
            { 地区: '华东', 销售额: 100 },
            { 地区: '华南', 销售额: 150 },
          ],
        })}
        embedded
        showQueryMeta
        queryPending={false}
      />,
    );
    expect(screen.getByTestId('row-0').textContent).toContain('华北');
    expect(screen.getByTestId('row-1').textContent).toContain('华东');
    expect(screen.getByTestId('row-2').textContent).toContain('华南');
  });

  it('shows truncation hint from API metadata', () => {
    render(
      <TableChartView
        chart={detailChart()}
        data={queryData({ rowCount: 1000, rowLimit: 1000, truncated: true, rows: Array.from({ length: 1000 }, () => ({ 地区: 'x', 销售额: 1 })) })}
        embedded
        showQueryMeta
        queryPending={false}
      />,
    );
    expect(screen.getByText(/已截断至 1000 行/)).toBeTruthy();
  });

  it('shows measuresOutOfSync message when grouped measures missing from query', () => {
    render(
      <TableChartView
        chart={groupedChart()}
        data={{
          chartId: 'c-group',
          columns: ['地区'],
          rows: [{ 地区: '华北' }],
          queryTimeMs: 5,
          cacheHit: false,
        }}
        embedded
        queryPending={false}
      />,
    );
    expect(screen.getByText(/度量列未返回/)).toBeTruthy();
  });

  it('handles header sort change via controlled onChange', () => {
    const { container } = render(
      <TableChartView
        chart={detailChart({ config: { chartType: 'table', dimensions: [{ field_name: 'region', display_name: '地区' }, { field_name: 'amount', display_name: '销售额' }], measures: [] } })}
        data={queryData()}
        embedded
        queryPending={false}
      />,
    );
    const table = within(container.querySelector('[data-testid="mock-table"]')!);
    fireEvent.click(table.getByTestId('sort-desc'));
    expect(table.getByTestId('row-0').textContent).toContain('华北');
    expect(table.getByTestId('row-2').textContent).toContain('华东');
  });

  it('reorders grouped measure default sort client-side for contiguous rowSpan', () => {
    const { container } = render(
      <TableChartView
        chart={groupedChart()}
        data={{
          chartId: 'c-group',
          columns: ['地区', '销售额'],
          rows: [
            { 地区: '华东', 销售额: 500 },
            { 地区: '华北', 销售额: 300 },
            { 地区: '华北', 销售额: 100 },
          ],
          queryTimeMs: 8,
          cacheHit: false,
          rowCount: 3,
        }}
        embedded
        queryPending={false}
      />,
    );
    const table = within(container.querySelector('[data-testid="mock-table"]')!);
    expect(table.getByTestId('cell-0-地区').getAttribute('data-rowspan')).toBe('2');
    expect(table.getByTestId('cell-1-地区').getAttribute('data-rowspan')).toBe('0');
    expect(table.getByTestId('cell-0-地区').textContent).toContain('华北');
  });

  it('resets header sort when query data refreshes', () => {
    const chart = detailChart({
      config: {
        chartType: 'table',
        dimensions: [
          { field_name: 'region', display_name: '地区' },
          { field_name: 'amount', display_name: '销售额' },
        ],
        measures: [],
      },
    });
    const { container, rerender } = render(
      <TableChartView chart={chart} data={queryData()} embedded queryPending={false} />,
    );
    const table = () => within(container.querySelector('[data-testid="mock-table"]')!);
    fireEvent.click(table().getByTestId('sort-desc'));
    expect(table().getByTestId('row-0').textContent).toContain('华北');

    rerender(
      <TableChartView
        chart={chart}
        data={queryData({ queryTimeMs: 99, rows: queryData().rows })}
        embedded
        queryPending={false}
      />,
    );
    expect(table().getByTestId('row-0').textContent).toContain('华北');
    expect(table().getByTestId('row-1').textContent).toContain('华东');
  });

  it('fires onSliceClick from row when linkage enabled', () => {
    const { container } = render(
      <TableChartView
        chart={detailChart()}
        data={queryData()}
        embedded
        queryPending={false}
        onSliceClick={onSliceClick}
      />,
    );
    const table = within(container.querySelector('[data-testid="mock-table"]')!);
    fireEvent.click(table.getByTestId('row-0'));
    expect(onSliceClick).toHaveBeenCalledWith('region', '华北');
  });
});
