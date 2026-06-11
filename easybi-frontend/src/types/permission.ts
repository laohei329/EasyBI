export type ResourceAclType = 'dashboard' | 'dataset' | 'datasource';

export type AclPermission = 'view' | 'edit' | 'manage' | 'deny';

export type AclSubjectType = 'user' | 'role';

export interface ResourcePermission {
  id: string;
  resourceType: string;
  resourceId: string;
  subjectType: AclSubjectType;
  subjectId: string;
  permission: AclPermission;
  createdAt: string;
}

export interface AclSubjectOption {
  subjectType: AclSubjectType;
  subjectId: string;
  label: string;
}

export interface AclSubjectsResponse {
  users: AclSubjectOption[];
  roles: AclSubjectOption[];
}

export interface ResourcePermissionRequest {
  resourceType: ResourceAclType;
  resourceId: string;
  subjectType: AclSubjectType;
  subjectId: string;
  permission: AclPermission;
}
