import type { CSSProperties } from 'react';
import type { DashboardThemeConfig } from '../types/dashboard';

export const DEFAULT_DASHBOARD_THEME: DashboardThemeConfig = {
  primaryColor: '#1677ff',
  canvasBackground: '#fafafa',
};

export function parseThemeConfig(raw?: Record<string, unknown> | null): DashboardThemeConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_DASHBOARD_THEME };
  }
  return {
    primaryColor:
      typeof raw.primaryColor === 'string' ? raw.primaryColor : DEFAULT_DASHBOARD_THEME.primaryColor,
    canvasBackground:
      typeof raw.canvasBackground === 'string'
        ? raw.canvasBackground
        : DEFAULT_DASHBOARD_THEME.canvasBackground,
    cardBackground:
      typeof raw.cardBackground === 'string' ? raw.cardBackground : undefined,
  };
}

export function themeToCssVars(theme: DashboardThemeConfig): CSSProperties {
  return {
    ['--easybi-primary' as string]: theme.primaryColor ?? DEFAULT_DASHBOARD_THEME.primaryColor,
  };
}
