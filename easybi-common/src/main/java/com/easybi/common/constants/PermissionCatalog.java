package com.easybi.common.constants;

import java.util.List;

/** 可分配给角色的权限清单（与前端角色编辑页、Flyway V1 种子角色一致）。 */
public final class PermissionCatalog {

    public static final List<String> ALL = List.of(
            Permissions.DATASOURCE_VIEW,
            Permissions.DATASOURCE_MANAGE,
            Permissions.DATASET_VIEW,
            Permissions.DATASET_MANAGE,
            Permissions.DASHBOARD_VIEW,
            Permissions.DASHBOARD_MANAGE,
            Permissions.AUDIT_VIEW,
            Permissions.USER_MANAGE,
            Permissions.ROLE_MANAGE);

    public static final String ADMIN_ROLE_JSON =
            "[\"datasource:manage\",\"datasource:view\",\"dataset:manage\",\"dataset:view\","
                    + "\"dashboard:manage\",\"dashboard:view\",\"audit:view\","
                    + "\"user:manage\",\"role:manage\"]";

    public static final String VIEWER_ROLE_JSON =
            "[\"datasource:view\",\"dataset:view\",\"dashboard:view\"]";

    private PermissionCatalog() {
    }
}
