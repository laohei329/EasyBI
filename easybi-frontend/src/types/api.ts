/**
 * 与后端 R<T> 统一响应体对齐的 API 类型定义。
 */
import type { Permission } from '../constants/permissions';

export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

/** {@code POST /auth/login}、refresh、session 响应（Token 仅 Cookie，不在 JSON）。 */
export interface AuthSessionResponse {
  tokenType: string;
  expiresInSeconds: number;
  username: string;
  displayName: string;
  roles: string[];
  permissions?: Permission[];
  warnings?: string[];
  mustChangePassword?: boolean;
}
