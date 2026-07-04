/** 资源级「可编辑/设计」判定（Summary canEdit / 旧 canManage 兼容）。 */
export function canEditDashboard(row: { canEdit?: boolean; canManage?: boolean } | null | undefined): boolean {
  if (!row) return false;
  return row.canEdit ?? row.canManage ?? false;
}
