package com.easybi.server.security;

import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.springframework.stereotype.Component;

@Aspect
@Component
public class RequireAclManageAspect {

    private final AclManageAuthorization aclManageAuthorization;
    private final AclManageResourceContextResolver resourceContextResolver;

    public RequireAclManageAspect(AclManageAuthorization aclManageAuthorization,
                                  AclManageResourceContextResolver resourceContextResolver) {
        this.aclManageAuthorization = aclManageAuthorization;
        this.resourceContextResolver = resourceContextResolver;
    }

    @Before("@annotation(requireAclManage)")
    public void checkAclManage(JoinPoint joinPoint, RequireAclManage requireAclManage) {
        AclResourceContext ctx = resourceContextResolver.resolve(joinPoint, requireAclManage);
        aclManageAuthorization.requireResourceManage(ctx.resourceType(), ctx.resourceId());
    }
}
