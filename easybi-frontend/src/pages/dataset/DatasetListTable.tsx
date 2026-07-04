import { Button, Card, Popconfirm, Space, Table } from 'antd';
import type { Dataset } from '../../types/dataset';

interface Props {
  list: Dataset[];
  loading: boolean;
  sourceNameMap: Record<string, string>;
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
  sourceNameMap,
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
                {row.canManage && (
                  <Button
                    size="small"
                    loading={previewingId === row.id}
                    onClick={() => onPreview(row.id)}
                  >
                    预览
                  </Button>
                )}
                {row.canManage && (
                  <Button size="small" onClick={() => onEdit(row)}>
                    编辑
                  </Button>
                )}
                {row.canResourceManage && (
                  <Button size="small" onClick={() => onAcl(row)}>
                    授权
                  </Button>
                )}
                {row.canResourceManage && (
                  <Popconfirm title="确认删除？" onConfirm={() => onDelete(row.id)}>
                    <Button size="small" danger loading={deletingId === row.id}>
                      删除
                    </Button>
                  </Popconfirm>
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
            pagination={{ pageSize: 10 }}
            columns={previewCols.map((c) => ({ title: c, dataIndex: c }))}
            dataSource={previewRows.map((r, i) => ({ ...r, key: i }))}
          />
        </Card>
      )}
    </>
  );
}
