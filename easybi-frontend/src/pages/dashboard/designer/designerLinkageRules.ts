import type { LinkageRule } from '../../../types/dashboard';

export function hasIncompleteLinkageRules(raw: LinkageRule[] | undefined): boolean {
  return (raw ?? []).some((r) => !r?.targetWidgetId?.trim() || !r?.sourceFieldId?.trim());
}

export function filterCompleteLinkageRules(raw: LinkageRule[] | undefined): LinkageRule[] {
  return (raw ?? []).filter((r) => r?.targetWidgetId?.trim() && r?.sourceFieldId?.trim());
}
