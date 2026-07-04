package com.easybi.server.security;

import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.stereotype.Component;

import java.lang.reflect.Method;

@Aspect
@Component
public class RequirePermissionAspect {

    private final PermissionChecker permissionChecker;

    public RequirePermissionAspect(PermissionChecker permissionChecker) {
        this.permissionChecker = permissionChecker;
    }

    @Before("@within(com.easybi.server.security.RequirePermission) || @annotation(com.easybi.server.security.RequirePermission)"
            + " || @within(com.easybi.server.security.RequireAnyPermission) || @annotation(com.easybi.server.security.RequireAnyPermission)")
    public void checkPermission(JoinPoint joinPoint) {
        RequireAnyPermission any = resolveAnyAnnotation(joinPoint);
        if (any != null) {
            permissionChecker.requireAnyPermission(any.value());
            return;
        }
        RequirePermission single = resolveAnnotation(joinPoint);
        if (single != null) {
            permissionChecker.requirePermission(single.value());
        }
    }

    private static RequirePermission resolveAnnotation(JoinPoint joinPoint) {
        MethodSignature signature = (MethodSignature) joinPoint.getSignature();
        Method method = signature.getMethod();
        RequirePermission onMethod = method.getAnnotation(RequirePermission.class);
        if (onMethod != null) {
            return onMethod;
        }
        Class<?> targetClass = joinPoint.getTarget().getClass();
        return targetClass.getAnnotation(RequirePermission.class);
    }

    private static RequireAnyPermission resolveAnyAnnotation(JoinPoint joinPoint) {
        MethodSignature signature = (MethodSignature) joinPoint.getSignature();
        Method method = signature.getMethod();
        RequireAnyPermission onMethod = method.getAnnotation(RequireAnyPermission.class);
        if (onMethod != null) {
            return onMethod;
        }
        Class<?> targetClass = joinPoint.getTarget().getClass();
        return targetClass.getAnnotation(RequireAnyPermission.class);
    }
}
