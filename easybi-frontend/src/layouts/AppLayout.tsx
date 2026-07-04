/**
 * 登录后主布局：侧边栏导航 + 顶栏用户信息 / 退出。
 */
import { Button, Layout, Menu, Typography, theme } from 'antd';
import {
  DashboardOutlined,
  DatabaseOutlined,
  DownloadOutlined,
  FileSearchOutlined,
  TableOutlined,
  UserOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import React, { useMemo } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/useAuthStore';
import { listAppNavigationPaths } from '../utils/navigationPaths';

const { Header, Sider, Content } = Layout;

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const { token } = theme.useToken();

  const menuItems = useMemo(() => {
    const iconByPath: Record<string, React.ReactNode> = {
      '/datasources': <DatabaseOutlined />,
      '/datasets': <TableOutlined />,
      '/dashboards': <DashboardOutlined />,
      '/export/tasks': <DownloadOutlined />,
      '/admin/users': <UserOutlined />,
      '/admin/roles': <SafetyCertificateOutlined />,
      '/admin/audit': <FileSearchOutlined />,
    };
    const labelByPath: Record<string, string> = {
      '/datasources': '数据源',
      '/datasets': '数据集',
      '/dashboards': '仪表盘',
      '/export/tasks': '导出任务',
      '/admin/users': '用户管理',
      '/admin/roles': '角色管理',
      '/admin/audit': '审计日志',
    };
    return listAppNavigationPaths(user).map((key) => ({
      key,
      icon: iconByPath[key],
      label: labelByPath[key] ?? key,
    }));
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
