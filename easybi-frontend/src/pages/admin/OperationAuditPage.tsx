/**
 * 审计管理：操作审计 + 查询审计（需 audit:view）。
 */
import { useQuery } from '@tanstack/react-query';
import { Alert, Card, Table, Tabs, Typography } from 'antd';
import { useState } from 'react';
import { queryKeys } from '../../api/queryKeys';
import { fetchOperationAudits, fetchQueryAudits } from '../../api/audit';
import { axiosErrorMessage } from '../../api/request';
import { formatAuditRange } from './operationAudit/constants';
import OperationAuditFilters from './operationAudit/OperationAuditFilters';
import QueryAuditFilters from './operationAudit/QueryAuditFilters';
import { operationAuditColumns, queryAuditColumns } from './operationAudit/auditColumns';

export default function OperationAuditPage() {
  const [activeTab, setActiveTab] = useState('operations');

  const [opPage, setOpPage] = useState(1);
  const [opPageSize, setOpPageSize] = useState(20);
  const [opAction, setOpAction] = useState<string | undefined>();
  const [opSuccess, setOpSuccess] = useState<boolean | undefined>();
  const [opUserId, setOpUserId] = useState('');
  const [opResourceType, setOpResourceType] = useState<string | undefined>();
  const [opRange, setOpRange] = useState<Parameters<typeof formatAuditRange>[0]>(null);

  const [qPage, setQPage] = useState(1);
  const [qPageSize, setQPageSize] = useState(20);
  const [qFailedOnly, setQFailedOnly] = useState<boolean | undefined>();
  const [qUserId, setQUserId] = useState('');
  const [qChartId, setQChartId] = useState('');
  const [qDatasetId, setQDatasetId] = useState('');
  const [qRange, setQRange] = useState<Parameters<typeof formatAuditRange>[0]>(null);

  const opTime = formatAuditRange(opRange);
  const qTime = formatAuditRange(qRange);

  const opFilters = {
    opPage,
    opPageSize,
    opAction,
    opSuccess,
    opUserId,
    opResourceType,
    from: opTime.from,
    to: opTime.to,
  };

  const qFilters = {
    qPage,
    qPageSize,
    qFailedOnly,
    qUserId,
    qChartId,
    qDatasetId,
    from: qTime.from,
    to: qTime.to,
  };

  const {
    data: opData,
    isLoading: opLoading,
    isError: opError,
    error: opErr,
  } = useQuery({
    queryKey: queryKeys.operationAudit(opFilters),
    queryFn: () =>
      fetchOperationAudits({
        page: opPage,
        size: opPageSize,
        action: opAction,
        success: opSuccess,
        userId: opUserId.trim() || undefined,
        resourceType: opResourceType,
        ...opTime,
      }),
    enabled: activeTab === 'operations',
  });

  const {
    data: qData,
    isLoading: qLoading,
    isError: qError,
    error: qErr,
  } = useQuery({
    queryKey: queryKeys.queryAudit(qFilters),
    queryFn: () =>
      fetchQueryAudits({
        page: qPage,
        size: qPageSize,
        failedOnly: qFailedOnly,
        userId: qUserId.trim() || undefined,
        chartId: qChartId.trim() || undefined,
        datasetId: qDatasetId.trim() || undefined,
        ...qTime,
      }),
    enabled: activeTab === 'queries',
  });

  return (
    <Card title="审计日志">
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'operations',
            label: '操作审计',
            children: (
              <>
                {opError && (
                  <Alert
                    type="error"
                    message={axiosErrorMessage(opErr)}
                    style={{ marginBottom: 16 }}
                    showIcon
                  />
                )}
                <OperationAuditFilters
                  range={opRange}
                  action={opAction}
                  resourceType={opResourceType}
                  userId={opUserId}
                  success={opSuccess}
                  onRangeChange={(range) => {
                    setOpRange(range);
                    setOpPage(1);
                  }}
                  onActionChange={(v) => {
                    setOpAction(v);
                    setOpPage(1);
                  }}
                  onResourceTypeChange={(v) => {
                    setOpResourceType(v);
                    setOpPage(1);
                  }}
                  onUserIdChange={(v) => {
                    setOpUserId(v);
                    setOpPage(1);
                  }}
                  onSuccessChange={(v) => {
                    setOpSuccess(v);
                    setOpPage(1);
                  }}
                />
                <Table
                  rowKey="id"
                  loading={opLoading}
                  dataSource={opData?.items ?? []}
                  columns={operationAuditColumns}
                  pagination={{
                    current: opPage,
                    pageSize: opPageSize,
                    total: opData?.total ?? 0,
                    showSizeChanger: true,
                    onChange: (p, size) => {
                      setOpPage(p);
                      setOpPageSize(size);
                    },
                  }}
                />
              </>
            ),
          },
          {
            key: 'queries',
            label: '查询审计',
            children: (
              <>
                {qError && (
                  <Alert
                    type="error"
                    message={axiosErrorMessage(qErr)}
                    style={{ marginBottom: 16 }}
                    showIcon
                  />
                )}
                <QueryAuditFilters
                  range={qRange}
                  failedOnly={qFailedOnly}
                  userId={qUserId}
                  chartId={qChartId}
                  datasetId={qDatasetId}
                  onRangeChange={(range) => {
                    setQRange(range);
                    setQPage(1);
                  }}
                  onFailedOnlyChange={(v) => {
                    setQFailedOnly(v);
                    setQPage(1);
                  }}
                  onUserIdChange={(v) => {
                    setQUserId(v);
                    setQPage(1);
                  }}
                  onChartIdChange={(v) => {
                    setQChartId(v);
                    setQPage(1);
                  }}
                  onDatasetIdChange={(v) => {
                    setQDatasetId(v);
                    setQPage(1);
                  }}
                />
                <Table
                  rowKey="id"
                  loading={qLoading}
                  dataSource={qData?.items ?? []}
                  columns={queryAuditColumns}
                  pagination={{
                    current: qPage,
                    pageSize: qPageSize,
                    total: qData?.total ?? 0,
                    showSizeChanger: true,
                    onChange: (p, size) => {
                      setQPage(p);
                      setQPageSize(size);
                    },
                  }}
                />
              </>
            ),
          },
        ]}
      />
      <Typography.Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 0 }}>
        仅展示当前租户审计记录。查询审计 SQL 为预览截断，完整 SQL 存于 bi_query_log。
      </Typography.Paragraph>
    </Card>
  );
}
