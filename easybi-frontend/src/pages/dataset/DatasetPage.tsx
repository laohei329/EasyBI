/**
 * 数据集管理：table / sql_query 创建、编辑与预览。
 */
import { Button, Card, Form, Typography } from 'antd';
import ResourceAclDrawer from '../../components/ResourceAclDrawer';
import { axiosErrorMessage } from '../../api/request';
import type { DatasetRequest } from '../../types/dataset';
import { PERMISSIONS } from '../../constants/permissions';
import { useCanManage } from '../../stores/useAuthStore';
import { useCategoryNameMap } from '../../hooks/useCategoryNameMap';
import DatasetFormModal from './DatasetFormModal';
import DatasetListTable from './DatasetListTable';
import { useDatasetPageActions } from './useDatasetPageActions';

export default function DatasetPage() {
  const canManage = useCanManage(PERMISSIONS.DATASET_MANAGE);
  const [form] = Form.useForm<DatasetRequest>();
  const categoryNames = useCategoryNameMap('dataset');

  const {
    listQuery,
    sourcesQuery,
    modalOpen,
    editing,
    previewRows,
    previewCols,
    previewingId,
    deletingId,
    aclOpen,
    aclTarget,
    saveMutation,
    openCreate,
    openEdit,
    closeModal,
    preview,
    remove,
    openAcl,
    closeAcl,
  } = useDatasetPageActions();

  const sources = sourcesQuery.data ?? [];
  const sourceNameMap = Object.fromEntries(sources.map((s) => [s.id, s.name]));

  return (
    <Card
      title="数据集"
      extra={
        canManage && (
          <Button type="primary" data-testid="dataset-create-btn" onClick={openCreate}>
            新建数据集
          </Button>
        )
      }
    >
      {listQuery.isError && (
        <Typography.Text type="danger" style={{ display: 'block', marginBottom: 8 }}>
          {axiosErrorMessage(listQuery.error)}
        </Typography.Text>
      )}
      <DatasetListTable
        list={listQuery.data ?? []}
        loading={listQuery.isLoading}
        categoryNames={categoryNames}
        sourceNameMap={sourceNameMap}
        canManage={canManage}
        previewingId={previewingId}
        deletingId={deletingId}
        previewCols={previewCols}
        previewRows={previewRows}
        onPreview={preview}
        onEdit={openEdit}
        onDelete={remove}
        onAcl={openAcl}
      />

      <DatasetFormModal
        open={modalOpen}
        editing={editing}
        sources={sources}
        form={form}
        saving={saveMutation.isPending}
        onClose={closeModal}
        onSubmit={(values) => saveMutation.mutate(values)}
      />

      {aclTarget && (
        <ResourceAclDrawer
          open={aclOpen}
          onClose={closeAcl}
          resourceType="dataset"
          resourceId={aclTarget.id}
          resourceLabel={aclTarget.name}
        />
      )}
    </Card>
  );
}
