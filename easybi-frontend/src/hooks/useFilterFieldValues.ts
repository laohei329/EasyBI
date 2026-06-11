import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../api/queryKeys';
import { loadFilterFieldValues } from '../utils/filterFieldValues';
import type { FilterCascadeQuery } from '../utils/filterCascade';

export function useFilterFieldValues(
  datasetId: string | undefined,
  fieldName: string | undefined,
  parentField?: string,
  cascade?: FilterCascadeQuery | null,
  requiresCascade?: boolean,
) {
  const cascadeReady =
    !requiresCascade ||
    !!(cascade?.cascadeField && (cascade.cascadeValue || cascade.cascadeValues?.length));

  return useQuery({
    queryKey: queryKeys.datasetFieldValues(
      datasetId,
      fieldName,
      parentField,
      cascade?.cascadeField,
      cascade?.cascadeValue,
      cascade?.cascadeValues?.join('\0') ?? '',
    ),
    queryFn: () => loadFilterFieldValues(datasetId!, fieldName!, parentField, cascade),
    enabled: !!datasetId && !!fieldName?.trim() && cascadeReady,
    staleTime: 60_000,
    retry: 1,
  });
}
