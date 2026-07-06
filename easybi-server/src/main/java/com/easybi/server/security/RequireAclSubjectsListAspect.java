package com.easybi.server.security;

import com.easybi.server.service.AclDirectoryService;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.stereotype.Component;

@Aspect
@Component
public class RequireAclSubjectsListAspect {

    private final AclDirectoryService aclDirectoryService;

    public RequireAclSubjectsListAspect(AclDirectoryService aclDirectoryService) {
        this.aclDirectoryService = aclDirectoryService;
    }

    @Before("@annotation(com.easybi.server.security.RequireAclSubjectsList)")
    public void checkSubjectsListAccess(JoinPoint joinPoint) {
        MethodSignature signature = (MethodSignature) joinPoint.getSignature();
        String[] names = signature.getParameterNames();
        Object[] args = joinPoint.getArgs();
        String resourceType = null;
        String resourceId = null;
        if (names != null && args != null) {
            for (int i = 0; i < names.length; i++) {
                if ("resourceType".equals(names[i]) && args[i] instanceof String type) {
                    resourceType = type;
                } else if ("resourceId".equals(names[i]) && args[i] instanceof String id) {
                    resourceId = id;
                }
            }
        }
        aclDirectoryService.requireListSubjectsAccess(resourceType, resourceId);
    }
}
