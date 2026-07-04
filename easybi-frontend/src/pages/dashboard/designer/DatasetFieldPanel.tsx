import { SearchOutlined } from '@ant-design/icons';
import { Input, Tag, Tree, Typography } from 'antd';
import type { DataNode } from 'antd/es/tree';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../../api/queryKeys';
import { fetchDataset } from '../../../api/dataset';
import type { DatasetField } from '../../../types/dataset';
import { fieldDragPayload, writeFieldDragPayload } from '../../../utils/fieldDrag';

function fieldIcon(dataType: string): string {
  const t = dataType?.toLowerCase() ?? '';
  if (t.includes('date') || t.includes('time')) return '📅';
  if (t.includes('int') || t.includes('decimal') || t.includes('float') || t.includes('num')) return '#';
  if (t.includes('bool')) return '⊘';
  return 'A';
}

interface Props {
  datasetId?: string;
  /** 仅可编辑时拉取数据集字段 */
  canEdit?: boolean;
  /** 点击字段：由父组件决定落入哪个槽位 */
  onFieldClick: (field: DatasetField, role: 'dimension' | 'measure') => void;
}

export default function DatasetFieldPanel({ datasetId, canEdit = true, onFieldClick }: Props) {
  const [keyword, setKeyword] = useState('');
  const { data: dataset, isLoading } = useQuery({
    queryKey: queryKeys.datasetFields(datasetId),
    queryFn: () => fetchDataset(datasetId!),
    enabled: canEdit && !!datasetId,
  });

  const filtered = useMemo(() => {
    const fields = dataset?.fields ?? [];
    const k = keyword.trim().toLowerCase();
    if (!k) return fields;
    return fields.filter(
      (f) =>
        f.fieldName.toLowerCase().includes(k) ||
        (f.displayName ?? '').toLowerCase().includes(k),
    );
  }, [dataset?.fields, keyword]);

  const startDrag = (e: React.DragEvent, field: DatasetField, role: 'dimension' | 'measure') => {
    writeFieldDragPayload(e.dataTransfer, fieldDragPayload(field, role));
  };

  const treeData = useMemo((): DataNode[] => {
    const dims: DataNode[] = [];
    const meas: DataNode[] = [];
    for (const f of filtered) {
      const isMeasure = f.fieldRole === 'measure';
      const role = isMeasure ? 'measure' : 'dimension';
      const title = (
        <span
          draggable
          style={{ cursor: 'grab', userSelect: 'none', display: 'inline-block', width: '100%' }}
          onClick={(e) => {
            e.stopPropagation();
            onFieldClick(f, role);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onFieldClick(f, role);
          }}
          onDragStart={(e) => startDrag(e, f, role)}
        >
          <Tag bordered={false} style={{ marginRight: 4, padding: '0 4px' }}>
            {fieldIcon(f.dataType)}
          </Tag>
          {f.displayName ? `${f.displayName}` : f.fieldName}
          <Typography.Text type="secondary" style={{ fontSize: 11, marginLeft: 4 }}>
            {f.fieldName}
          </Typography.Text>
        </span>
      );
      const node: DataNode = {
        key: `${isMeasure ? 'mea' : 'dim'}:${f.fieldName}`,
        title,
        isLeaf: true,
      };
      if (isMeasure) meas.push(node);
      else dims.push(node);
    }
    return [
      { key: 'dim-group', title: `维度 (${dims.length})`, selectable: false, children: dims },
      { key: 'mea-group', title: `度量 (${meas.length})`, selectable: false, children: meas },
    ];
  }, [filtered, onFieldClick]);

  if (!datasetId) {
    return <Typography.Text type="secondary">请先选择数据集</Typography.Text>;
  }

  if (isLoading) {
    return <Typography.Text type="secondary">加载字段…</Typography.Text>;
  }

  return (
    <div
      style={{
        border: '1px solid #f0f0f0',
        borderRadius: 6,
        padding: 8,
        background: '#fafafa',
        maxHeight: 220,
        overflow: 'auto',
      }}
    >
      <Typography.Text strong style={{ fontSize: 12 }}>
        数据集字段
      </Typography.Text>
      <Typography.Paragraph type="secondary" style={{ fontSize: 11, margin: '4px 0 8px' }}>
        拖拽字段到下方槽位，或先点槽位再点字段
      </Typography.Paragraph>
      <Input
        size="small"
        prefix={<SearchOutlined />}
        placeholder="搜索字段"
        allowClear
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        style={{ marginBottom: 8 }}
      />
      <Tree
        showLine
        defaultExpandAll
        blockNode
        treeData={treeData}
        onSelect={(keys) => {
          const key = keys[0];
          if (!key || typeof key !== 'string' || key.endsWith('-group')) return;
          const [prefix, fieldName] = key.split(':');
          const field = filtered.find((f) => f.fieldName === fieldName);
          if (!field) return;
          onFieldClick(field, prefix === 'mea' ? 'measure' : 'dimension');
        }}
      />
    </div>
  );
}
