import type { NavigateFunction } from 'react-router-dom';
import type { ChartConfig } from '../types/chart';
import type { DashboardLayout, FilterConfig } from '../types/dashboard';
import type { JumpConfig } from '../types/interaction';
import type { GlobalFilterInput } from './dashboardQueryFilters';
import { iterateFilterWidgets } from './dashboardLayoutUtils';
import { sanitizeWebUrl } from './webUrl';

export function isJumpEnabled(config: Pick<ChartConfig, 'jump'>): boolean {
  const j = config.jump;
  if (!j?.enabled) return false;
  if (j.type === 'dashboard') return !!j.targetDashboardId?.trim();
  if (j.type === 'url') return !!j.url?.trim();
  return false;
}

function substitute(template: string, fieldName: string, value: string): string {
  return template
    .replace(/\{value\}/g, encodeURIComponent(value))
    .replace(new RegExp(`\\{${fieldName}\\}`, 'g'), encodeURIComponent(value));
}

/** 执行跳转（仪表盘或外链） */
export function executeJump(
  jump: JumpConfig,
  fieldName: string,
  value: string,
  navigate: NavigateFunction,
): void {
  if (!value?.trim()) return;

  if (jump.type === 'dashboard' && jump.targetDashboardId) {
    const params = new URLSearchParams();
    const mappings = jump.params?.length
      ? jump.params
      : [{ field: fieldName, param: fieldName }];
    for (const m of mappings) {
      if (m.field === fieldName || m.field === '*') {
        params.set(m.param, value);
      }
    }
    const path = `/dashboards/${jump.targetDashboardId}${params.toString() ? `?${params}` : ''}`;
    if (jump.openInNewTab) {
      window.open(`${window.location.origin}${path}`, '_blank');
    } else {
      navigate(path);
    }
    return;
  }

  if (jump.type === 'url' && jump.url) {
    const substituted = substitute(jump.url, fieldName, value);
    const safeUrl = sanitizeWebUrl(substituted);
    if (!safeUrl) return;
    if (jump.openInNewTab) {
      window.open(safeUrl, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = safeUrl;
    }
  }
}

/**
 * 从 URL 查询参数恢复全局筛选器（跳转带参进入仪表盘）。
 */
export function globalFiltersFromSearchParams(
  layout: DashboardLayout,
  searchParams: URLSearchParams,
): GlobalFilterInput[] {
  const out: GlobalFilterInput[] = [];
  iterateFilterWidgets(layout, (w) => {
    const cfg = (w.config ?? {}) as FilterConfig;
    const fieldName = cfg.fieldName;
    if (!fieldName) return;
    const paramName = cfg.paramName ?? fieldName;
    const v = searchParams.get(paramName) ?? searchParams.get(fieldName);
    if (v != null && v !== '') {
      out.push({ widgetId: w.id, fieldName, value: v });
    }
    const values = searchParams.getAll(`${paramName}[]`);
    if (values.length === 0) {
      const altValues = searchParams.getAll(`${fieldName}[]`);
      if (altValues.length > 0) {
        out.push({ widgetId: w.id, fieldName, value: '', values: altValues });
      }
    } else {
      out.push({ widgetId: w.id, fieldName, value: '', values });
    }
  });
  return out;
}

export function mergeGlobalFiltersWithParams(
  existing: GlobalFilterInput[],
  fromUrl: GlobalFilterInput[],
): GlobalFilterInput[] {
  const map = new Map(existing.map((f) => [f.widgetId, f]));
  for (const f of fromUrl) {
    map.set(f.widgetId, { ...map.get(f.widgetId), ...f });
  }
  return Array.from(map.values());
}
