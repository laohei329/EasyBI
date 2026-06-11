/** 表头展示名：与 field_name 相同时不落库，避免冗余 */
export function normalizeTableHeaderAlias(
  fieldName: string,
  alias?: string,
): string | undefined {
  const field = fieldName.trim();
  const trimmed = alias?.trim();
  if (!trimmed || trimmed === field) return undefined;
  return trimmed;
}
