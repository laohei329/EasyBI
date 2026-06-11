/**
 * 登录页：JWT 认证入口；dev 演示账号由后端 DevSeedUserBootstrap 创建（Flyway 不插入用户）。
 */
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Form, Input, Typography, message } from 'antd';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';

type LoginLocationState = { from?: { pathname: string } };
import { safeRedirectPath } from '../../utils/safeRedirect';
import { useAuthStore } from '../../stores/useAuthStore';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const redirectTo = safeRedirectPath(
    (location.state as LoginLocationState | null)?.from?.pathname,
  );

  if (isAuthenticated) {
    const mustChange = useAuthStore.getState().mustChangePassword;
    return <Navigate to={mustChange ? '/change-password' : redirectTo} replace />;
  }

  const onFinish = async (values: { username: string; password: string }) => {
    setLoading(true);
    setError(null);
    try {
      const warnings = await login(values.username, values.password);
      for (const w of warnings) {
        message.warning(w, 10);
      }
      const mustChange = useAuthStore.getState().mustChangePassword;
      navigate(mustChange ? '/change-password' : redirectTo, { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : '登录失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f0f2f5',
      }}
    >
      <Card style={{ width: 400 }}>
        <Typography.Title level={3} style={{ textAlign: 'center' }}>
          EasyBI 登录
        </Typography.Title>
        {error && <Alert type="error" message={error} style={{ marginBottom: 16 }} />}
        <Form
          layout="vertical"
          data-testid="login-form"
          onFinish={onFinish}
          initialValues={{ username: 'admin' }}
        >
          <Form.Item
            name="username"
            label="用户名"
            rules={[{ required: true, message: '请输入用户名' }]}
          >
            <Input prefix={<UserOutlined />} placeholder="admin" data-testid="login-username" />
          </Form.Item>
          <Form.Item
            name="password"
            label="密码"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="admin123" data-testid="login-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading} data-testid="login-submit">
            登录
          </Button>
        </Form>
        <Typography.Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 0 }}>
          演示账号（dev 环境）：admin / admin123，viewer / viewer123
        </Typography.Paragraph>
      </Card>
    </div>
  );
}
