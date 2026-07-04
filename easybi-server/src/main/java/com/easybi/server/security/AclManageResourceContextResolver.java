package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.dto.ResourcePermissionRequest;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.stereotype.Component;

/** 解析 {@link RequireAclManage} 所需的资源类型与 ID。 */
@Component
public class AclManageResourceContextResolver {

    private final BiResourcePermissionMapper permissionMapper;

    public AclManageResourceContextResolver(BiResourcePermissionMapper permissionMapper) {
        this.permissionMapper = permissionMapper;
    }

    public AclResourceContext resolve(JoinPoint joinPoint, RequireAclManage annotation) {
        String permissionIdParam = annotation.permissionIdParam();
        if (permissionIdParam != null && !permissionIdParam.isBlank()) {
            String id = findArgument(joinPoint, permissionIdParam);
            BiResourcePermission perm = permissionMapper.selectById(id);
            if (perm == null) {
                throw new BizException(404, "Permission not found");
            }
            return new AclResourceContext(perm.getResourceType(), perm.getResourceId());
        }
        String resourceType = AclManageResourceTypes.resolve(joinPoint, annotation);
        String resourceId = resolveResourceId(joinPoint);
        if (resourceId == null || resourceId.isBlank()) {
            throw new BizException(400, "resourceId is required");
        }
        return new AclResourceContext(resourceType, resourceId);
    }

    private static String resolveResourceId(JoinPoint joinPoint) {
        MethodSignature signature = (MethodSignature) joinPoint.getSignature();
        String[] names = signature.getParameterNames();
        Object[] args = joinPoint.getArgs();
        if (names == null || args == null) {
            throw new IllegalStateException("Cannot resolve ACL resourceId");
        }
        for (int i = 0; i < names.length; i++) {
            if ("resourceId".equals(names[i]) && args[i] instanceof String id) {
                return id;
            }
            if ("request".equals(names[i]) && args[i] instanceof ResourcePermissionRequest request) {
                return request.resourceId();
            }
        }
        throw new IllegalStateException("Cannot resolve ACL resourceId");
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
