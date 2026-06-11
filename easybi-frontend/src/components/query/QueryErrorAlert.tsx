import { Alert, Typography } from 'antd';
import { axiosErrorMessage } from '../../api/request';

type QueryErrorAlertProps = {
  error: unknown;
  /** banner：仪表盘查询条；inline：筛选器内联；page：整页错误 */
  variant?: 'banner' | 'inline' | 'page';
  title?: string;
  style?: React.CSSProperties;
};

/** 统一 Query / 仪表盘数据加载错误展示。 */
export default function QueryErrorAlert({
  error,
  variant = 'banner',
  title,
  style,
}: QueryErrorAlertProps) {
  const message = axiosErrorMessage(error);

  if (variant === 'inline') {
    return (
      <Typography.Text type="danger" style={style}>
        {message}
      </Typography.Text>
    );
  }

  if (variant === 'page') {
    return (
      <Alert
        type="error"
        showIcon
        message={title ?? '加载失败'}
        description={message}
        style={style}
      />
    );
  }

  return (
    <Alert
      type="warning"
      showIcon
      message={title ?? '部分图表加载失败'}
      description={message}
      style={{ marginBottom: 8, ...style }}
    />
  );
}
