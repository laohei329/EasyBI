package com.easybi.server.security;

/** {@link RequireAclManage} 解析出的资源类型与 ID。 */
public record AclResourceContext(String resourceType, String resourceId) {
}
