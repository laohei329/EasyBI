import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

interface Props {
  width: number;
  minWidth?: number;
  maxWidth?: number;
  onWidthChange: (width: number) => void;
  children: ReactNode;
  style?: CSSProperties;
}

/** 左侧带拖拽条的固定宽度面板（用于设计器右侧配置区）。 */
export default function ResizablePanel({
  width,
  minWidth = 280,
  maxWidth = 560,
  onWidthChange,
  children,
  style,
}: Props) {
  const dragging = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(width);
  const [hover, setHover] = useState(false);

  const clamp = useCallback(
    (w: number) => Math.min(maxWidth, Math.max(minWidth, w)),
    [minWidth, maxWidth],
  );

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      const delta = startX.current - e.clientX;
      onWidthChange(clamp(startWidth.current + delta));
    };
    const onUp = () => {
      dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, [clamp, onWidthChange]);

  const onMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    dragging.current = true;
    startX.current = e.clientX;
    startWidth.current = width;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  return (
    <div
      style={{
        display: 'flex',
        flexShrink: 0,
        width,
        minWidth: width,
        maxWidth: width,
        height: '100%',
        ...style,
      }}
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="调整面板宽度"
        style={{
          width: 6,
          flexShrink: 0,
          cursor: 'col-resize',
          background: hover ? '#1677ff33' : 'transparent',
        }}
        onMouseDown={onMouseDown}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      />
      <div style={{ flex: 1, minWidth: 0, overflow: 'hidden', height: '100%' }}>{children}</div>
    </div>
  );
}
