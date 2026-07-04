import { Card } from 'antd';
import type { CSSProperties, ReactNode } from 'react';
import type { DashboardThemeConfig } from '../../../types/dashboard';
import { cardStyle } from './gridUtils';

/** 无标题时设计器内保留的可拖拽标题栏高度 */
const EDIT_EMPTY_TITLE_DRAG_MIN_HEIGHT = 24;

function isBlankTitle(title: ReactNode): boolean {
  if (title === undefined || title === null) return true;
  if (typeof title === 'string') return title.trim() === '';
  return false;
}

/** 标题栏拖拽；内容区 dashboard-widget-inner 内交互不触发拖曳 */
export default function DragCard({
  widgetId,
  title,
  border,
  themeConfig,
  editable,
  onSelect,
  onOpenConfig,
  children,
  headerStyles,
  bodyStyle,
  /** 为 true 时不包 dashboard-widget-inner，由子组件自行划分拖拽区与交互区 */
  bareInner,
  className,
  suppressClickSelect,
}: {
  widgetId: string;
  title?: ReactNode;
  border?: string;
  themeConfig?: DashboardThemeConfig;
  editable?: boolean;
  onSelect?: (id: string, options?: { additive?: boolean }) => void;
  onOpenConfig?: (id: string) => void;
  children: ReactNode;
  headerStyles?: React.ComponentProps<typeof Card>['styles'];
  bodyStyle?: CSSProperties;
  bareInner?: boolean;
  className?: string;
  suppressClickSelect?: boolean;
}) {
  const blankTitle = isBlankTitle(title);
  const showEditDragHeader = editable && !bareInner;
  const cardTitle = showEditDragHeader ? (
    <div
      className="dashboard-drag-handle"
      style={{
        cursor: 'move',
        userSelect: 'none',
        minHeight: blankTitle ? EDIT_EMPTY_TITLE_DRAG_MIN_HEIGHT : undefined,
        display: 'flex',
        alignItems: 'center',
      }}
      title={blankTitle ? '拖拽移动' : undefined}
    >
      {!blankTitle ? title : null}
    </div>
  ) : blankTitle ? undefined : title;

  return (
    <div
      style={{ height: '100%', width: '100%' }}
      onClick={(e) => {
        e.stopPropagation();
        if (!suppressClickSelect) {
          onSelect?.(widgetId, { additive: e.ctrlKey || e.metaKey });
        }
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onOpenConfig?.(widgetId);
      }}
    >
      <Card
        size="small"
        className={className}
        title={cardTitle}
        style={{ ...cardStyle(themeConfig, border), height: '100%', display: 'flex', flexDirection: 'column' }}
        styles={{
          ...headerStyles,
          body: {
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            ...bodyStyle,
          },
        }}
      >
        {bareInner ? (
          children
        ) : (
          <div
            className="dashboard-widget-inner"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </div>
        )}
      </Card>
    </div>
  );
}
