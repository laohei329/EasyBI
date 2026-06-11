import type { DatasetField } from '../types/dataset';

export const FIELD_DRAG_MIME = 'application/x-easybi-field';

export interface FieldDragPayload {
  fieldName: string;
  displayName?: string;
  role: 'dimension' | 'measure';
  dataType?: string;
}

export function fieldDragPayload(field: DatasetField, role: 'dimension' | 'measure'): FieldDragPayload {
  return {
    fieldName: field.fieldName,
    displayName: field.displayName,
    role,
    dataType: field.dataType,
  };
}

export function readFieldDragPayload(dataTransfer: DataTransfer): FieldDragPayload | null {
  const raw = dataTransfer.getData(FIELD_DRAG_MIME);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as FieldDragPayload;
    if (!parsed?.fieldName) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeFieldDragPayload(dataTransfer: DataTransfer, payload: FieldDragPayload) {
  dataTransfer.setData(FIELD_DRAG_MIME, JSON.stringify(payload));
  dataTransfer.effectAllowed = 'copy';
}
