package com.easybi.common.constants;

import java.util.Collection;

/**
 * 内置角色 ID（与 Flyway V1 种子数据一致）。特权判断应基于角色 ID，而非角色显示名。
 */
public final class BuiltinRoles {

    public static final String ADMIN_ROLE_ID = "role-admin";
    public static final String VIEWER_ROLE_ID = "role-viewer";

    private BuiltinRoles() {
    }

    public static boolean isAdminRoleId(String roleId) {
        return roleId != null && ADMIN_ROLE_ID.equalsIgnoreCase(roleId.trim());
    }

    public static boolean isViewerRoleId(String roleId) {
        return roleId != null && VIEWER_ROLE_ID.equalsIgnoreCase(roleId.trim());
    }

    /** Flyway 种子内置角色（admin / viewer），不可删除或改 permissions。 */
    public static boolean isBuiltinRoleId(String roleId) {
        return isAdminRoleId(roleId) || isViewerRoleId(roleId);
    }

    /** 是否持有内置管理员角色（跳过 ACL / 行级 dataScope）。 */
    public static boolean hasAdminPrivilege(Collection<String> roleIds) {
        if (roleIds == null || roleIds.isEmpty()) {
            return false;
        }
        for (String roleId : roleIds) {
            if (isAdminRoleId(roleId)) {
                return true;
            }
        }
        return false;
    }
}
