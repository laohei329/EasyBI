package com.easybi.server.security;

import com.easybi.common.constants.BuiltinRoles;

import java.util.Collection;

/** 从角色 ID 解析会话级权限标志。 */
public final class AuthorityFlags {

    private AuthorityFlags() {
    }

    /** admin 内置角色跳过行级 dataScope 过滤。 */
    public static boolean skipRowLevel(Collection<String> roleIds) {
        return BuiltinRoles.hasAdminPrivilege(roleIds);
    }
}
