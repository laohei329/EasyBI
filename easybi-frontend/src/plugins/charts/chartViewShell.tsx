import { Card, Spin, Typography } from 'antd';
import type { ReactNode } from 'react';
import type { ChartQueryResult, ChartStyleConfig } from '../../types/chart';
import { cardHeaderStyle } from '../../utils/chartStyle';

export function queryMetaLabel(data: ChartQueryResult, suffix?: string): string {
  if (data.error) return '查询失败';
  const base = data.cacheHit ? '缓存' : `${data.queryTimeMs}ms`;
  return suffix ? `${base} · ${suffix}` : base;
}

/** 设计/联调角标：预览与发布页传 showQueryMeta=false */
export function chartQueryExtra(
  data: ChartQueryResult | undefined,
  showQueryMeta: boolean | undefined,
  suffix?: string,
): string | undefined {
  if (!showQueryMeta || !data || data.error) return undefined;
  return queryMetaLabel(data, suffix);
}

interface ShellProps {
  title?: string;
  titleAlign?: ChartStyleConfig['titleAlign'];
  /** embedded 时是否在组件内渲染标题（设计器预览=true，画布网格=false） */
  showInlineTitle?: boolean;
  embedded?: boolean;
  loading?: boolean;
  extra?: ReactNode;
  children?: ReactNode;
}

/** 仪表盘网格内嵌时由外层 Card 提供标题，避免双层标题。 */
export function ChartViewShell({
  title,
  titleAlign,
  showInlineTitle,
  embedded,
  loading,
  extra,
  children,
}: ShellProps) {
  if (embedded) {
    if (loading) {
      return (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 100,
            height: '100%',
          }}
        >
          <Spin />
        </div>
      );
    }
    return (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          position: 'relative',
        }}
      >
        {showInlineTitle && title ? (
          <Typography.Text
            strong
            style={{
              display: 'block',
              textAlign: titleAlign ?? 'left',
              fontSize: 14,
              marginBottom: 4,
            }}
          >
            {title}
          </Typography.Text>
        ) : null}
        {extra ? (
          <Typography.Text
            type="secondary"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              zIndex: 1,
              fontSize: 11,
              lineHeight: 1.2,
              pointerEvents: 'none',
            }}
          >
            {extra}
          </Typography.Text>
        ) : null}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            width: '100%',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {children}
        </div>
      </div>
    );
  }

  if (loading) {
    return <Card title={title} loading size="small" styles={cardHeaderStyle(titleAlign)} />;
  }

  return (
    <Card title={title} size="small" extra={extra} styles={cardHeaderStyle(titleAlign)}>
      {children}
    </Card>
  );
}
