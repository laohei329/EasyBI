package com.easybi.common;

/**
 * 全局常量。Phase 1 单租户，{@link #DEFAULT_TENANT_ID} 写入各表默认值。
 */
public final class EasyBIConstants {

    /** MVP 默认租户 ID，对应 bi_* 表 tenant_id 列。 */
    public static final String DEFAULT_TENANT_ID = "default";

    private EasyBIConstants() {
    }
}
