import { useEffect, useState } from 'react';
import { getChartPlugin, loadChartPlugin } from '../../../plugins/charts/registry';
import type { ChartPlugin } from '../../../plugins/charts/types';
import type { ChartType } from '../../../types/chart';

/** 设计器配置面板：异步解析图表插件，加载完成后触发重渲染 */
export function useChartPlugin(chartType?: ChartType): ChartPlugin | undefined {
  const [plugin, setPlugin] = useState<ChartPlugin | undefined>(() =>
    chartType ? getChartPlugin(chartType) : undefined,
  );

  useEffect(() => {
    if (!chartType) {
      setPlugin(undefined);
      return;
    }
    const cached = getChartPlugin(chartType);
    if (cached) {
      setPlugin(cached);
      return;
    }
    let cancelled = false;
    void loadChartPlugin(chartType).then((loaded) => {
      if (!cancelled) setPlugin(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [chartType]);

  return plugin;
}
