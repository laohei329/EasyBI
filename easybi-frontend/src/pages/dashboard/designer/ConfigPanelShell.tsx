import { Button } from 'antd';
import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  onDone: () => void;
}

/** 设计器右侧配置区：内容可滚动 + 底部「完成」 */
export default function ConfigPanelShell({ children, onDone }: Props) {
  return (
    <div
      style={{
        padding: 8,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{children}</div>
      <div
        style={{
          flexShrink: 0,
          paddingTop: 12,
          marginTop: 8,
          borderTop: '1px solid #f0f0f0',
        }}
      >
        <Button type="primary" block onClick={onDone}>
          完成
        </Button>
      </div>
    </div>
  );
}
