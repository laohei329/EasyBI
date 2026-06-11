package com.easybi.server.audit;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** 标记需写入 {@code bi_audit_log} 的操作（AOP 切面处理）。 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Audited {

    /** 如 auth.login / dashboard.save */
    String action();

    String resourceType() default "";

    /** SpEL，如 {@code #id}、{@code #request.username()} */
    String resourceId() default "";

    /** 失败时是否记录（如登录失败） */
    boolean logOnFailure() default false;
}
