import { Select } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../api/queryKeys';
import { fetchCategories } from '../api/categories';
import type { CategoryType } from '../types/category';

interface Props {
  categoryType: CategoryType;
  value?: string | null;
  onChange?: (value: string | undefined) => void;
  disabled?: boolean;
  placeholder?: string;
  allowClear?: boolean;
}

/** 按资源类型拉取 bi_category 下拉（可选父级在管理端维护）。 */
export default function CategorySelect({
  categoryType,
  value,
  onChange,
  disabled,
  placeholder = '选择分类（可选）',
  allowClear = true,
}: Props) {
  const { data: categories = [], isLoading } = useQuery({
    queryKey: queryKeys.categories(categoryType),
    queryFn: () => fetchCategories(categoryType),
  });

  return (
    <Select
      allowClear={allowClear}
      disabled={disabled}
      loading={isLoading}
      placeholder={placeholder}
      value={value ?? undefined}
      onChange={(v) => onChange?.(v)}
      options={categories.map((c) => ({ value: c.id, label: c.name }))}
      showSearch
      optionFilterProp="label"
    />
  );
}
