package com.easybi.server.security;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * 按资源类型要求对应 manage 权限（dashboard / dataset / datasource）。
 * {@link #resourceTypeParam()} 为方法参数名：String 类型直接取值，或 {@code request} 表示
 * {@link com.easybi.server.dto.ResourcePermissionRequest#resourceType()}。
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface RequireAclManage {
    /** 方法参数名：String 直接取值，或 {@code request} 表示请求体 resourceType。 */
    String resourceTypeParam() default "resourceType";
    /** 若设置，从该路径/参数对应的 ACL 记录 id 解析 resourceType（用于 revoke）。 */
    String permissionIdParam() default "";
}
