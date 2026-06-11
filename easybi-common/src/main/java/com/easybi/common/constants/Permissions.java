package com.easybi.common.constants;

/** 权限字符串常量（与前端 hasPermission 保持一致） */
public final class Permissions {

    public static final String DASHBOARD_VIEW = "dashboard:view";
    public static final String DASHBOARD_MANAGE = "dashboard:manage";
    public static final String DATASET_VIEW = "dataset:view";
    public static final String DATASET_MANAGE = "dataset:manage";
    public static final String DATASOURCE_VIEW = "datasource:view";
    public static final String DATASOURCE_MANAGE = "datasource:manage";
    /** 平台级租户管理（创建/停用租户，跨 tenant 只读列表） */
    public static final String PLATFORM_MANAGE = "platform:manage";
    /** 查看本租户操作审计日志 */
    public static final String AUDIT_VIEW = "audit:view";

    private Permissions() {
    }
}
