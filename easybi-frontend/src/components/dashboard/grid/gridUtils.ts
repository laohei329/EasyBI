import type { CSSProperties } from 'react';
import type { DashboardThemeConfig } from '../../../types/dashboard';

export function gridItemShellClass(selected: boolean, editable: boolean): string | undefined {
  if (!editable || !selected) return undefined;
  return 'dashboard-grid-item-selected';
}

export function cardStyle(theme?: DashboardThemeConfig, border?: string): CSSProperties {
  return {
    height: '100%',
    border,
    ...(theme?.cardBackground ? { background: theme.cardBackground } : {}),
  };
}
