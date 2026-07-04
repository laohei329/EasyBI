package com.easybi.server.security;

import com.easybi.server.dto.ResourcePermissionRequest;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.reflect.MethodSignature;

/** 从控制器方法参数解析 ACL 资源类型。 */
final class AclManageResourceTypes {

    private AclManageResourceTypes() {
    }

    static String resolve(JoinPoint joinPoint, RequireAclManage annotation) {
        String paramName = annotation.resourceTypeParam();
        MethodSignature signature = (MethodSignature) joinPoint.getSignature();
        String[] names = signature.getParameterNames();
        Object[] args = joinPoint.getArgs();
        if (names == null || args == null) {
            throw new IllegalStateException("Cannot resolve ACL resource type parameter: " + paramName);
        }
        for (int i = 0; i < names.length; i++) {
            if (!paramName.equals(names[i])) {
                continue;
            }
            Object arg = args[i];
            if (arg instanceof String type) {
                return type;
            }
            if (arg instanceof ResourcePermissionRequest request) {
                return request.resourceType();
            }
        }
        throw new IllegalStateException("Cannot resolve ACL resource type parameter: " + paramName);
    }
}
