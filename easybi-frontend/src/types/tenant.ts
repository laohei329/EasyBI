/** 租户 API */
export interface TenantResponse {
  id: string;
  name: string;
  status: string;
  plan: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TenantPublicResponse {
  id: string;
  name: string;
}

export interface TenantCreateRequest {
  id: string;
  name: string;
  plan?: string;
  adminUsername?: string;
  adminPassword: string;
  adminDisplayName?: string;
}

export interface TenantCreateResponse {
  tenant: TenantResponse;
  adminUsername: string;
}

export interface TenantUpdateRequest {
  name?: string;
  status?: 'active' | 'suspended';
  plan?: string;
}
