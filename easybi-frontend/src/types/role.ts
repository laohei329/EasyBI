import type { Permission } from '../constants/permissions';

export interface RoleResponse {
  id: string;
  name: string;
  description?: string | null;
  permissions: Permission[];
  builtin: boolean;
}

export interface RoleCreateRequest {
  name: string;
  description?: string;
  permissions: Permission[];
}

export interface RoleUpdateRequest {
  description?: string;
  permissions?: Permission[];
}