/**
 * 首次登录改密（DevSeedUserBootstrap 演示账号 mustChangePassword=true 时进入）。
 */
import { LockOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Form, Input, Typography, message } from 'antd';
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { fetchSession } from '../../api/auth';
import { useAuthStore } from '../../stores/useAuthStore';
import { defaultHomePath } from '../../utils/defaultHomePath';

export default function ChangePasswordPage() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const mustChangePassword = useAuthStore((s) => s.mustChangePassword);
  const user = useAuthStore((s) => s.user);
  const changePassword = useAuthStore((s) => s.changePassword);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void fetchSession();
  }, []);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (!mustChangePassword) {
    const home = defaultHomePath(user) ?? '/login';
    return <Navigate to={home} replace />;
  }

  const onFinish = async (values: { currentPassword: string; newPassword: string; confirm: string }) => {
    if (values.newPassword !== values.confirm) {
      setError('两次输入的新密码不一致');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await changePassword(values.currentPassword, values.newPassword);
      message.success('密码已更新');
    } catch (e) {
      setError(e instanceof Error ? e.message : '修改密码失败');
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
      <Card style={{ width: 420 }}>
        <Typography.Title level={3} style={{ textAlign: 'center' }}>
          首次登录须修改密码
        </Typography.Title>
        <Typography.Paragraph type="secondary">
          检测到您仍在使用演示初始密码，请设置新密码后再继续使用。
        </Typography.Paragraph>
        {error && <Alert type="error" message={error} style={{ marginBottom: 16 }} />}
        <Form layout="vertical" onFinish={onFinish}>
          <Form.Item
            name="currentPassword"
            label="当前密码"
            rules={[{ required: true, message: '请输入当前密码' }]}
          >
            <Input.Password prefix={<LockOutlined />} data-testid="change-password-current" />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="新密码"
            rules={[
              { required: true, message: '请输入新密码' },
              { min: 8, message: '至少 8 位' },
            ]}
          >
            <Input.Password prefix={<LockOutlined />} data-testid="change-password-new" />
          </Form.Item>
          <Form.Item
            name="confirm"
            label="确认新密码"
            rules={[{ required: true, message: '请再次输入新密码' }]}
          >
            <Input.Password prefix={<LockOutlined />} data-testid="change-password-confirm" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading} data-testid="change-password-submit">
            保存并继续
          </Button>
        </Form>
      </Card>
    </div>
  );
}
