import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import ChartWidget from './ChartWidget';
import type { ChartItem } from '../../types/dashboard';

vi.mock('../../plugins/charts/registry', () => ({
  getChartPlugin: vi.fn(),
  loadChartPlugin: vi.fn(),
}));

import { getChartPlugin, loadChartPlugin } from '../../plugins/charts/registry';

const chart: ChartItem = {
  id: 'c1',
  widgetId: 'w1',
  title: 'Sales',
  chartType: 'bar',
  datasetId: 'ds-1',
  config: { chartType: 'bar', dimensions: [], measures: [] },
};

describe('ChartWidget', () => {
  beforeEach(() => {
    vi.mocked(getChartPlugin).mockReset();
    vi.mocked(loadChartPlugin).mockReset();
  });

  it('shows error when plugin load fails', async () => {
    vi.mocked(getChartPlugin).mockReturnValue(undefined);
    vi.mocked(loadChartPlugin).mockRejectedValue(new Error('load failed'));

    render(<ChartWidget chart={chart} embedded />);

    await waitFor(() => {
      expect(screen.getByText('load failed')).toBeTruthy();
    });
  });

  it('shows query error from data payload', () => {
    vi.mocked(getChartPlugin).mockReturnValue({
      type: 'bar',
      label: 'Bar',
      editor: {
        showDimensions: true,
        showMeasures: true,
      },
      defaultConfig: () => ({ chartType: 'bar' }),
      View: () => null,
    });

    render(
      <ChartWidget
        chart={chart}
        embedded
        data={{
          chartId: 'c1',
          columns: [],
          rows: [],
          queryTimeMs: 0,
          cacheHit: false,
          error: 'SQL timeout',
        }}
      />,
    );

    expect(screen.getByText('SQL timeout')).toBeTruthy();
  });
});
