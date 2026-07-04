export interface UserResponse {
  id: string;
  username: string;
  displayName: string;
  status: string;
  roleIds: string[];
  roleNames: string[];
}

export interface UserCreateRequest {
  username: string;
  password: string;
  displayName?: string;
  roleIds: string[];
}

export interface UserUpdateRequest {
  displayName?: string;
  status?: 'active' | 'disabled';
  password?: string;
  roleIds?: string[];
}
