package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.stereotype.Component;

/** 解析 {@link RequireAclManage} 所需的资源类型。 */
@Component
public class AclManageResourceTypeResolver {

    private final BiResourcePermissionMapper permissionMapper;

    public AclManageResourceTypeResolver(BiResourcePermissionMapper permissionMapper) {
        this.permissionMapper = permissionMapper;
    }

    public String resolve(JoinPoint joinPoint, RequireAclManage annotation) {
        String permissionIdParam = annotation.permissionIdParam();
        if (permissionIdParam != null && !permissionIdParam.isBlank()) {
            String id = findArgument(joinPoint, permissionIdParam);
            BiResourcePermission perm = permissionMapper.selectById(id);
            if (perm == null) {
                throw new BizException(404, "Permission not found");
            }
            return perm.getResourceType();
        }
        return AclManageResourceTypes.resolve(joinPoint, annotation);
    }

    private static String findArgument(JoinPoint joinPoint, String paramName) {
        MethodSignature signature = (MethodSignature) joinPoint.getSignature();
        String[] names = signature.getParameterNames();
        Object[] args = joinPoint.getArgs();
        if (names == null || args == null) {
            throw new IllegalStateException("Cannot resolve ACL parameter: " + paramName);
        }
        for (int i = 0; i < names.length; i++) {
            if (paramName.equals(names[i]) && args[i] != null) {
                return args[i].toString();
            }
        }
        throw new IllegalStateException("Cannot resolve ACL parameter: " + paramName);
    }
}
