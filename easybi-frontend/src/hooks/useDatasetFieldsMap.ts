import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { fetchDataset } from '../api/dataset';
import { queryKeys } from '../api/queryKeys';
import type { DatasetField } from '../types/dataset';

/** 按 datasetId 批量拉取字段元数据（下钻查询展示名解析等） */
export function useDatasetFieldsMap(
  datasetIds: string[],
  enabled = true,
): Record<string, DatasetField[]> {
  const uniqueIds = useMemo(
    () => (enabled ? [...new Set(datasetIds.filter((id): id is string => !!id?.trim()))] : []),
    [datasetIds, enabled],
  );

  const queries = useQueries({
    queries: uniqueIds.map((id) => ({
      queryKey: queryKeys.datasetFields(id),
      queryFn: () => fetchDataset(id),
      staleTime: 60_000,
      enabled,
    })),
  });

  return useMemo(() => {
    const map: Record<string, DatasetField[]> = {};
    uniqueIds.forEach((id, index) => {
      const fields = queries[index]?.data?.fields;
      if (fields?.length) {
        map[id] = fields;
      }
    });
    return map;
  }, [uniqueIds, queries]);
}
