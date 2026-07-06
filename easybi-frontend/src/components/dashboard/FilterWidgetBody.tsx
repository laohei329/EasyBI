import { Button, DatePicker, Input, Select, Space, TreeSelect, Typography } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import QueryErrorAlert from '../query/QueryErrorAlert';
import RangeFilterControl from './RangeFilterControl';
import { useFilterFieldValues } from '../../hooks/useFilterFieldValues';
import type { DashboardLayout, FilterConfig } from '../../types/dashboard';
import type { GlobalFilterValue } from '../../stores/useDashboardStore';
import { selectFilterValues } from '../../utils/globalFilterState';
import { isRangeFilter } from '../../utils/filterRangeUtils';
import { resolveFilterCascadeQuery } from '../../utils/filterCascade';
import type { FilterFieldValuesLoader } from '../../utils/filterFieldValues';
import type { DashboardQueryScopeOptions } from '../../utils/dashboardQueryScope';
import {
  buildTreeFromFieldValues,
  sanitizeTreeCheckedValues,
  toAntdTreeSelectData,
  treeHasDuplicateValues,
} from '../../utils/treeFilter';

interface Props {
  cfg: FilterConfig;
  datasetId?: string;
  gf?: GlobalFilterValue;
  layout?: DashboardLayout;
  globalFilters?: GlobalFilterValue[];
  /** 布局是否可编辑（拖拽），不影响筛选器是否可操作 */
  editable?: boolean;
  widgetId: string;
  onFilterChange?: (
    widgetId: string,
    fieldName: string,
    value: string,
    valueTo?: string,
    values?: string[],
  ) => void;
  fieldValuesLoader?: FilterFieldValuesLoader;
  fieldValuesQueryKeyPrefix?: readonly unknown[];
  filterQueryScope?: DashboardQueryScopeOptions;
  /** 级联父级查找用全量 layout（Tab 内嵌时与 layout 不同） */
  rootLayout?: DashboardLayout;
}

function FilterFieldRow({
  label,
  children,
  editable,
  filterType,
}: {
  label?: string;
  children: ReactNode;
  editable?: boolean;
  filterType?: FilterConfig['filterType'];
}) {
  const text = label?.trim() || '筛选器';
  const typeClass = filterType ? ` dashboard-filter-field-row--${filterType}` : '';
  return (
    <div className={`dashboard-filter-field-row${typeClass}`}>
      <span
        className={`dashboard-filter-field-row__label${editable ? ' dashboard-drag-handle' : ''}`}
        style={editable ? { cursor: 'move', userSelect: 'none' } : undefined}
        title={editable ? `${text}（拖拽移动）` : text}
      >
        {text}
      </span>
      <div
        className={`dashboard-filter-field-row__control${editable ? ' dashboard-filter-interactive' : ''}`}
        onMouseDown={editable ? (e) => e.stopPropagation() : undefined}
        onClick={editable ? (e) => e.stopPropagation() : undefined}
      >
        {children}
      </div>
    </div>
  );
}

export default function FilterWidgetBody({
  cfg,
  datasetId,
  gf,
  layout,
  globalFilters = [],
  widgetId,
  editable,
  onFilterChange,
  fieldValuesLoader,
  fieldValuesQueryKeyPrefix,
  filterQueryScope,
  rootLayout,
}: Props) {
  const filterType = cfg.filterType ?? 'select';

  const requiresCascade = !!cfg.cascadeFrom?.widgetId;
  const cascadeLayout = rootLayout ?? layout;
  const cascadeQuery = useMemo(() => {
    if (!cascadeLayout || !requiresCascade) return null;
    return resolveFilterCascadeQuery(cfg, cascadeLayout, globalFilters, filterQueryScope);
  }, [cfg, cascadeLayout, globalFilters, requiresCascade, filterQueryScope]);

  const cascadeBlocked = requiresCascade && !cascadeQuery;
  /** editable 仅控制布局拖拽；筛选交互由 onFilterChange 决定是否可用 */
  const filterDisabled = !onFilterChange || cascadeBlocked;

  const needsFieldValues =
    filterType === 'tree' || filterType === 'select' || filterType === 'button';

  const { data: fieldValuesResult, isLoading, isError, error, refetch } = useFilterFieldValues(
    needsFieldValues ? datasetId : undefined,
    cfg.fieldName,
    filterType === 'tree' ? cfg.treeParentField : undefined,
    cascadeQuery,
    requiresCascade,
    fieldValuesLoader,
    fieldValuesQueryKeyPrefix,
  );

  const selectOptions = useMemo(() => {
    const items = fieldValuesResult?.values ?? [];
    return items.map((i) => ({ value: i.value, label: i.value }));
  }, [fieldValuesResult?.values]);

  const treeResolved = useMemo(() => {
    if (filterType !== 'tree') return null;
    const treeData = buildTreeFromFieldValues(fieldValuesResult?.values ?? []);
    return {
      treeData,
      antdTree: toAntdTreeSelectData(treeData),
    };
  }, [filterType, fieldValuesResult?.values]);

  const fieldValuesHint = !datasetId ? (
    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
      请先在设计器配置数据集并保存
    </Typography.Text>
  ) : requiresCascade && !cascadeQuery ? (
    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
      请先选择上级筛选器
    </Typography.Text>
  ) : isLoading ? (
    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
      加载选项…
    </Typography.Text>
  ) : isError ? (
    <Space direction="vertical" size={4}>
      <QueryErrorAlert error={error} variant="inline" />
      <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} onClick={() => refetch()}>
        重试
      </Button>
    </Space>
  ) : null;

  const wrap = (node: ReactNode) => (
    <div className="dashboard-filter-widget-content">
      <FilterFieldRow label={cfg.label} editable={editable} filterType={filterType}>
        {node}
      </FilterFieldRow>
    </div>
  );

  if (filterType === 'tree') {
    if (!datasetId || cascadeBlocked || isLoading || isError || !treeResolved) {
      return fieldValuesHint ? wrap(fieldValuesHint) : null;
    }
    const { treeData, antdTree } = treeResolved;
    const checked = sanitizeTreeCheckedValues(treeData, gf?.values);
    const treeDuplicate = treeHasDuplicateValues(treeData);
    return wrap(
      <div className="dashboard-filter-tree-control">
        {treeDuplicate && (
          <Typography.Text type="warning" className="dashboard-filter-tree-control__hint">
            树节点值存在重复，勾选可能异常，请检查数据源字段值是否唯一
          </Typography.Text>
        )}
        <TreeSelect
        treeCheckable
        treeDefaultExpandAll
        showCheckedStrategy={TreeSelect.SHOW_CHILD}
        style={{ width: '100%' }}
        placeholder="选择"
        disabled={filterDisabled}
        treeData={antdTree}
        maxTagCount="responsive"
        value={checked.length ? checked : undefined}
        onChange={(vals) =>
          onFilterChange?.(
            widgetId,
            cfg.fieldName,
            '',
            undefined,
            sanitizeTreeCheckedValues(treeData, vals as string[]),
          )
        }
        allowClear
      />
      </div>,
    );
  }

  if (filterType === 'dateRange') {
    return wrap(
      <DatePicker.RangePicker
        key={widgetId}
        id={`easybi-filter-${widgetId}`}
        style={{ width: '100%' }}
        disabled={filterDisabled}
        value={gf?.value && gf?.valueTo ? [dayjs(gf.value), dayjs(gf.valueTo)] : null}
        onChange={(dates) =>
          onFilterChange?.(
            widgetId,
            cfg.fieldName,
            dates?.[0]?.format('YYYY-MM-DD') ?? '',
            dates?.[1]?.format('YYYY-MM-DD') ?? '',
          )
        }
      />,
    );
  }

  if (isRangeFilter(cfg)) {
    return wrap(
      <RangeFilterControl
        cfg={cfg}
        gf={gf}
        disabled={filterDisabled}
        widgetId={widgetId}
        onFilterChange={onFilterChange}
      />,
    );
  }

  if (filterType === 'input') {
    return wrap(
      <InputFilterField
        disabled={filterDisabled}
        value={gf?.value ?? ''}
        widgetId={widgetId}
        fieldName={cfg.fieldName}
        onFilterChange={onFilterChange}
      />,
    );
  }

  if (filterType === 'button') {
    const active = gf?.value;
    if (!datasetId || cascadeBlocked || isLoading) return fieldValuesHint ? wrap(fieldValuesHint) : null;
    if (isError) return fieldValuesHint ? wrap(fieldValuesHint) : null;
    return wrap(
      <Space wrap size={[4, 4]} className="dashboard-filter-button-group">
        <Button
          size="small"
          type={!active ? 'primary' : 'default'}
          disabled={filterDisabled}
          onClick={() => onFilterChange?.(widgetId, cfg.fieldName, '')}
        >
          全部
        </Button>
        {selectOptions.map((o) => (
          <Button
            key={o.value}
            size="small"
            type={active === o.value ? 'primary' : 'default'}
            disabled={filterDisabled}
            onClick={() => onFilterChange?.(widgetId, cfg.fieldName, o.value)}
          >
            {o.label}
          </Button>
        ))}
      </Space>,
    );
  }

  if (filterType === 'select') {
    if (!datasetId || cascadeBlocked || isLoading) return fieldValuesHint ? wrap(fieldValuesHint) : null;
    if (isError) return fieldValuesHint ? wrap(fieldValuesHint) : null;
    const selected = selectFilterValues(gf);
    return wrap(
      <Select
        mode="multiple"
        allowClear
        maxTagCount="responsive"
        placeholder="全部"
        style={{ width: '100%' }}
        disabled={filterDisabled}
        value={selected}
        options={selectOptions}
        onChange={(vals) =>
          onFilterChange?.(
            widgetId,
            cfg.fieldName,
            '',
            undefined,
            (vals as string[]) ?? [],
          )
        }
      />,
    );
  }

  return null;
}

function InputFilterField({
  disabled,
  value,
  widgetId,
  fieldName,
  onFilterChange,
}: {
  disabled: boolean;
  value: string;
  widgetId: string;
  fieldName: string;
  onFilterChange?: Props['onFilterChange'];
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    setDraft(value);
  }, [value, widgetId]);

  const commit = (next: string) => {
    onFilterChange?.(widgetId, fieldName, next.trim());
  };

  return (
    <Input
      allowClear
      placeholder="输入筛选值，回车或失焦生效"
      disabled={disabled}
      style={{ width: '100%' }}
      value={draft}
      onChange={(e) => {
        const next = e.target.value;
        setDraft(next);
        if (next === '') commit('');
      }}
      onBlur={() => commit(draft)}
      onPressEnter={() => commit(draft)}
    />
  );
}
