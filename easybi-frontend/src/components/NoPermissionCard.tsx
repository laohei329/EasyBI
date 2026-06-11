/** 无 view 权限时的统一提示卡片。 */
import { Card, Typography } from 'antd';

import { Link } from 'react-router-dom';

type NoPermissionCardProps = {
  resourceLabel: string;
  backTo?: string;
  backLabel?: string;
};

export default function NoPermissionCard({
  resourceLabel,
  backTo = '/dashboards',
  backLabel = '返回仪表盘',
}: NoPermissionCardProps) {
  return (
    <Card>
      <Typography.Text type="secondary">无{resourceLabel}查看权限</Typography.Text>
      {' '}
      <Link to={backTo}>{backLabel}</Link>
    </Card>
  );
}
