import { Spin } from 'antd';
import { Suspense, type ReactNode } from 'react';

/** 路由级 lazy 页面统一 Suspense 占位。 */
export default function LazyPage({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
          <Spin size="large" />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
