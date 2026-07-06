import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import { useState } from 'react';
import { createDataset, deleteDataset, fetchDatasets, previewDataset, updateDataset } from '../../api/dataset';
import { fetchDataSources } from '../../api/datasource';
import { invalidateAfterDatasetMutation } from '../../api/queryKeys';
import { axiosErrorMessage } from '../../api/request';
import type { Dataset, DatasetRequest } from '../../types/dataset';
import { normalizeDatasetSubmit } from './datasetFormUtils';

export function useDatasetPageActions() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Dataset | null>(null);
  const [previewRows, setPreviewRows] = useState<Record<string, unknown>[]>([]);
  const [previewCols, setPreviewCols] = useState<string[]>([]);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [aclOpen, setAclOpen] = useState(false);
  const [aclTarget, setAclTarget] = useState<Dataset | null>(null);

  const listQuery = useQuery({
    queryKey: queryKeys.datasets(),
    queryFn: fetchDatasets,
  });

  const sourcesQuery = useQuery({
    queryKey: queryKeys.datasources(),
    queryFn: fetchDataSources,
  });

  const saveMutation = useMutation({
    mutationFn: async (values: DatasetRequest) => {
      const body = normalizeDatasetSubmit(values);
      if (editing) {
        return updateDataset(editing.id, body);
      }
      return createDataset(body);
    },
    onSuccess: () => {
      message.success(editing ? '保存成功' : '创建成功');
      setModalOpen(false);
      setEditing(null);
      invalidateAfterDatasetMutation(queryClient);
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteDataset(id),
    onSuccess: () => {
      message.success('已删除');
      invalidateAfterDatasetMutation(queryClient);
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
    onSettled: () => setDeletingId(null),
  });

  const previewMutation = useMutation({
    mutationFn: (id: string) => previewDataset(id),
    onSuccess: (r) => {
      setPreviewCols(r.columns);
      setPreviewRows(r.rows);
      message.success(`预览 ${r.rows.length} 行 (${r.elapsedMs}ms)`);
    },
    onError: (e: unknown) => message.error(axiosErrorMessage(e)),
    onSettled: () => setPreviewingId(null),
  });

  const preview = (id: string) => {
    setPreviewingId(id);
    previewMutation.mutate(id);
  };

  const remove = (id: string) => {
    setDeletingId(id);
    deleteMutation.mutate(id);
  };

  const openAcl = (row: Dataset) => {
    setAclTarget(row);
    setAclOpen(true);
  };

  const closeAcl = () => {
    setAclOpen(false);
    setAclTarget(null);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (row: Dataset) => {
    setEditing(row);
    setModalOpen(true);
  };

  return {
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
  };
}
