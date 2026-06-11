import { DatePicker, Input, Select, Space } from 'antd';
import type { Dayjs } from 'dayjs';

const { RangePicker } = DatePicker;

interface Props {
  range: [Dayjs, Dayjs] | null;
  failedOnly?: boolean;
  userId: string;
  chartId: string;
  datasetId: string;
  onRangeChange: (range: [Dayjs, Dayjs] | null) => void;
  onFailedOnlyChange: (failedOnly?: boolean) => void;
  onUserIdChange: (userId: string) => void;
  onChartIdChange: (chartId: string) => void;
  onDatasetIdChange: (datasetId: string) => void;
}

export default function QueryAuditFilters({
  range,
  failedOnly,
  userId,
  chartId,
  datasetId,
  onRangeChange,
  onFailedOnlyChange,
  onUserIdChange,
  onChartIdChange,
  onDatasetIdChange,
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
        placeholder="结果"
        style={{ width: 140 }}
        options={[{ value: true, label: '仅失败' }]}
        value={failedOnly}
        onChange={onFailedOnlyChange}
      />
      <Input
        allowClear
        placeholder="用户 ID"
        style={{ width: 160 }}
        value={userId}
        onChange={(e) => onUserIdChange(e.target.value)}
      />
      <Input
        allowClear
        placeholder="图表 ID"
        style={{ width: 160 }}
        value={chartId}
        onChange={(e) => onChartIdChange(e.target.value)}
      />
      <Input
        allowClear
        placeholder="数据集 ID"
        style={{ width: 160 }}
        value={datasetId}
        onChange={(e) => onDatasetIdChange(e.target.value)}
      />
    </Space>
  );
}
