package com.easybi.server.security;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * {@code GET /permissions/subjects} 进门鉴权：无 resourceId 时需任一全局 manage；
 * 有 resourceId 时需该资源 manage ACL。
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface RequireAclSubjectsList {
}
