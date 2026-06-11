import type { ChartItem } from '../types/dashboard';
import type { FilterConfig } from '../types/dashboard';

/** 解析筛选器使用的数据集（配置优先，否则取仪表盘内首个图表数据集） */
export function resolveFilterDatasetId(
  cfg: FilterConfig,
  charts: ChartItem[],
  fallbackDatasetId?: string,
): string | undefined {
  if (cfg.datasetId?.trim()) return cfg.datasetId.trim();
  return charts.find((c) => c.datasetId)?.datasetId ?? fallbackDatasetId;
}
