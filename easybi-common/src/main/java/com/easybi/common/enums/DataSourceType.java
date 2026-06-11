package com.easybi.common.enums;

/**
 * 外部数据源类型：预设 MySQL/PostgreSQL，或通用 JDBC（自定义 URL + 驱动）。
 */
public enum DataSourceType {
    MYSQL("mysql"),
    POSTGRESQL("postgresql"),
    /** 任意 JDBC 驱动；查询 SQL 方言由配置 sqlDialect 决定 */
    JDBC("jdbc"),
    /** 仅用于 JDBC 数据源的查询 SQL 方言，不作为 source_type 存储 */
    ORACLE("oracle"),
    SQLSERVER("sqlserver");

    private final String code;

    DataSourceType(String code) {
        this.code = code;
    }

    public String getCode() {
        return code;
    }

    public static DataSourceType fromCode(String code) {
        if (code == null) {
            throw new IllegalArgumentException("sourceType is required");
        }
        for (DataSourceType t : values()) {
            if (t.code.equalsIgnoreCase(code)) {
                return t;
            }
        }
        throw new IllegalArgumentException("Unsupported source type: " + code);
    }
}
