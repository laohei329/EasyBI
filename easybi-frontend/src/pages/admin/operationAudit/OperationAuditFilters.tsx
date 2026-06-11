import { DatePicker, Input, Select, Space } from 'antd';
import type { Dayjs } from 'dayjs';
import { OPERATION_ACTION_OPTIONS, RESOURCE_TYPE_OPTIONS } from './constants';

const { RangePicker } = DatePicker;

interface Props {
  range: [Dayjs, Dayjs] | null;
  action?: string;
  resourceType?: string;
  userId: string;
  success?: boolean;
  onRangeChange: (range: [Dayjs, Dayjs] | null) => void;
  onActionChange: (action?: string) => void;
  onResourceTypeChange: (resourceType?: string) => void;
  onUserIdChange: (userId: string) => void;
  onSuccessChange: (success?: boolean) => void;
}

export default function OperationAuditFilters({
  range,
  action,
  resourceType,
  userId,
  success,
  onRangeChange,
  onActionChange,
  onResourceTypeChange,
  onUserIdChange,
  onSuccessChange,
}: Props) {
  return (
    <Space wrap style={{ marginBottom: 16 }}>
      <RangePicker
        value={range}
        onChange={(vals) => onRangeChange(vals as [Dayjs, Dayjs] | null)}
        allowClear
      />
      <Select
        allowClear
        placeholder="操作类型"
        style={{ width: 180 }}
        options={OPERATION_ACTION_OPTIONS}
        value={action}
        onChange={onActionChange}
      />
      <Select
        allowClear
        placeholder="资源类型"
        style={{ width: 140 }}
        options={RESOURCE_TYPE_OPTIONS}
        value={resourceType}
        onChange={onResourceTypeChange}
      />
      <Input
        allowClear
        placeholder="用户 ID"
        style={{ width: 160 }}
        value={userId}
        onChange={(e) => onUserIdChange(e.target.value)}
      />
      <Select
        allowClear
        placeholder="结果"
        style={{ width: 120 }}
        options={[
          { value: true, label: '成功' },
          { value: false, label: '失败' },
        ]}
        value={success}
        onChange={onSuccessChange}
      />
    </Space>
  );
}
