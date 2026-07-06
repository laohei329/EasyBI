import type { LinkageRule } from '../../../types/dashboard';
import { filterCompleteLinkageRules } from '../../../utils/linkageRules';

export function hasIncompleteLinkageRules(raw: LinkageRule[] | undefined): boolean {
  return (raw ?? []).some((r) => !r?.targetWidgetId?.trim() || !r?.sourceFieldId?.trim());
}

export { filterCompleteLinkageRules };
