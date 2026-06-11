package com.easybi.metadata.adapter.model;

import com.easybi.common.enums.DataSourceType;

/**
 * 外部数据源连接配置（密码为明文，调用方负责解密）。
 */
public record ConnectionConfig(
        DataSourceType sourceType,
        String host,
        int port,
        String database,
        String username,
        String password,
        String defaultSchema,
        Integer maxPoolSize,
        Integer queryTimeoutMs,
        String customJdbcUrl,
        String customDriverClassName,
        DataSourceType sqlDialect
) {

    public String jdbcUrl() {
        if (customJdbcUrl != null && !customJdbcUrl.isBlank()) {
            return customJdbcUrl.trim();
        }
        return switch (sourceType) {
            case MYSQL -> String.format(
                    "jdbc:mysql://%s:%d/%s?useUnicode=true&characterEncoding=utf8&serverTimezone=UTC&allowPublicKeyRetrieval=true&useSSL=false",
                    host, port, database);
            case POSTGRESQL -> String.format("jdbc:postgresql://%s:%d/%s", host, port, database);
            case JDBC -> throw new IllegalStateException("JDBC data source requires jdbcUrl in config");
            case ORACLE, SQLSERVER ->
                    throw new IllegalStateException("Oracle/SQL Server dialect is query-only; use source_type=jdbc");
        };
    }

    public String driverClassName() {
        if (customDriverClassName != null && !customDriverClassName.isBlank()) {
            return customDriverClassName.trim();
        }
        return switch (sourceType) {
            case MYSQL -> "com.mysql.cj.jdbc.Driver";
            case POSTGRESQL -> "org.postgresql.Driver";
            case JDBC -> throw new IllegalStateException("JDBC data source requires driverClassName in config");
            case ORACLE, SQLSERVER ->
                    throw new IllegalStateException("Oracle/SQL Server dialect is query-only; use source_type=jdbc");
        };
    }

    /** 图表 SQL 生成/方言解析使用的类型（JDBC 时取自配置的 sqlDialect）。 */
    public DataSourceType effectiveSqlDialect() {
        if (sqlDialect != null) {
            return sqlDialect;
        }
        if (sourceType == DataSourceType.JDBC) {
            return DataSourceType.MYSQL;
        }
        return sourceType;
    }

    public int effectiveMaxPoolSize() {
        return maxPoolSize != null && maxPoolSize > 0 ? maxPoolSize : 10;
    }

    public int effectiveQueryTimeoutMs() {
        return queryTimeoutMs != null && queryTimeoutMs > 0 ? queryTimeoutMs : 30_000;
    }
}
