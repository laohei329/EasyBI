import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../api/queryKeys';
import { fetchCategories } from '../api/categories';
import type { CategoryType } from '../types/category';
import { useMemo } from 'react';

/** 将分类 id 映射为名称，用于列表展示。 */
export function useCategoryNameMap(categoryType: CategoryType) {
  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.categories(categoryType),
    queryFn: () => fetchCategories(categoryType),
    staleTime: 60_000,
  });
  return useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories],
  );
}
