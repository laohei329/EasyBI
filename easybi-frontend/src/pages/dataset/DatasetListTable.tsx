import { Button, Card, Popconfirm, Space, Table } from 'antd';
import type { Dataset } from '../../types/dataset';

interface Props {
  list: Dataset[];
  loading: boolean;
  categoryNames: Record<string, string>;
  sourceNameMap: Record<string, string>;
  canManage: boolean;
  previewingId: string | null;
  deletingId: string | null;
  previewCols: string[];
  previewRows: Record<string, unknown>[];
  onPreview: (id: string) => void;
  onEdit: (row: Dataset) => void;
  onDelete: (id: string) => void;
  onAcl: (row: Dataset) => void;
}

export default function DatasetListTable({
  list,
  loading,
  categoryNames,
  sourceNameMap,
  canManage,
  previewingId,
  deletingId,
  previewCols,
  previewRows,
  onPreview,
  onEdit,
  onDelete,
  onAcl,
}: Props) {
  return (
    <>
      <Table
        loading={loading}
        rowKey="id"
        dataSource={list}
        columns={[
          { title: '名称', dataIndex: 'name' },
          {
            title: '分类',
            dataIndex: 'categoryId',
            render: (id: string | null | undefined) =>
              id ? categoryNames[id] ?? id : '—',
          },
          { title: '类型', dataIndex: 'datasetType' },
          {
            title: '公开可用',
            dataIndex: 'publishSafe',
            render: (v: boolean) => (v ? '是' : '否'),
          },
          {
            title: '数据源',
            dataIndex: 'sourceId',
            render: (id: string) => sourceNameMap[id] ?? id,
          },
          {
            title: '操作',
            render: (_, row) => (
              <Space>
                <Button
                  size="small"
                  loading={previewingId === row.id}
                  onClick={() => onPreview(row.id)}
                >
                  预览
                </Button>
                {canManage && (
                  <>
                    <Button size="small" onClick={() => onAcl(row)}>
                      授权
                    </Button>
                    <Button size="small" onClick={() => onEdit(row)}>
                      编辑
                    </Button>
                    <Popconfirm title="确认删除？" onConfirm={() => onDelete(row.id)}>
                      <Button size="small" danger loading={deletingId === row.id}>
                        删除
                      </Button>
                    </Popconfirm>
                  </>
                )}
              </Space>
            ),
          },
        ]}
      />

      {previewCols.length > 0 && (
        <Card size="small" title="预览结果" style={{ marginTop: 16 }}>
          <Table
            size="small"
            dataSource={previewRows.map((r, i) => ({ key: i, ...r }))}
            columns={previewCols.map((c) => ({ title: c, dataIndex: c }))}
            scroll={{ x: true }}
          />
        </Card>
      )}
    </>
  );
}
