/**
 * 登录后主布局：侧边栏导航 + 顶栏用户信息 / 退出。
 */
import { Button, Layout, Menu, Typography, theme } from 'antd';
import {
  DashboardOutlined,
  DatabaseOutlined,
  DownloadOutlined,
  FileSearchOutlined,
  FolderOutlined,
  TableOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../api/queryKeys';
import { fetchCurrentTenant } from '../api/tenant';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { PERMISSIONS } from '../constants/permissions';
import { hasPermission, useAuthStore, canManageAnyResource } from '../stores/useAuthStore';

const { Header, Sider, Content } = Layout;

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const { token } = theme.useToken();

  const { data: currentTenant } = useQuery({
    queryKey: queryKeys.tenantCurrent(),
    queryFn: fetchCurrentTenant,
    staleTime: 300_000,
  });

  const menuItems = useMemo(() => {
    const items: { key: string; icon: React.ReactNode; label: string }[] = [];
    if (hasPermission(user, PERMISSIONS.DATASOURCE_VIEW)) {
      items.push({ key: '/datasources', icon: <DatabaseOutlined />, label: '数据源' });
    }
    if (hasPermission(user, PERMISSIONS.DATASET_VIEW)) {
      items.push({ key: '/datasets', icon: <TableOutlined />, label: '数据集' });
    }
    if (hasPermission(user, PERMISSIONS.DASHBOARD_VIEW)) {
      items.push({ key: '/dashboards', icon: <DashboardOutlined />, label: '仪表盘' });
      items.push({ key: '/export/tasks', icon: <DownloadOutlined />, label: '导出任务' });
    }
    if (hasPermission(user, PERMISSIONS.PLATFORM_MANAGE)) {
      items.push({ key: '/admin/tenants', icon: <TeamOutlined />, label: '租户管理' });
    }
    if (hasPermission(user, PERMISSIONS.AUDIT_VIEW)) {
      items.push({ key: '/admin/audit', icon: <FileSearchOutlined />, label: '审计日志' });
    }
    if (canManageAnyResource(user)) {
      items.push({ key: '/admin/categories', icon: <FolderOutlined />, label: '资源分类' });
    }
    return items;
  }, [user]);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider breakpoint="lg" collapsedWidth={0}>
        <div
          style={{
            height: 48,
            margin: 16,
            color: '#fff',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          EasyBI
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[
            menuItems.find((m) => location.pathname.startsWith(m.key))?.key ?? location.pathname,
          ]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            padding: '0 24px',
            background: token.colorBgContainer,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Typography.Text>
            {user?.displayName ?? user?.username ?? '用户'}
            {currentTenant?.name ?? user?.tenantId
              ? ` · ${currentTenant?.name ?? user?.tenantId}`
              : ''}
            {user?.roles?.length ? ` (${user.roles.join(', ')})` : ''}
          </Typography.Text>
          <Button onClick={() => { logout(); navigate('/login'); }}>退出</Button>
        </Header>
        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
