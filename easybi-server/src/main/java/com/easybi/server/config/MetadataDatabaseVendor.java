package com.easybi.server.config;

import com.baomidou.mybatisplus.annotation.DbType;

import java.util.Locale;

/**
 * EasyBI 元库（spring.datasource）JDBC 方言识别。
 * Flyway 脚本位于 {@code db/migration/<vendor>/}。
 */
public enum MetadataDatabaseVendor {

    MYSQL("mysql"),
    POSTGRESQL("postgresql"),
    ORACLE("oracle"),
    SQLSERVER("sqlserver");

    private final String folder;

    MetadataDatabaseVendor(String folder) {
        this.folder = folder;
    }

    public String folder() {
        return folder;
    }

    public String flywayClasspathLocation() {
        return "classpath:db/migration/" + folder;
    }

    public DbType mybatisDbType() {
        return switch (this) {
            case POSTGRESQL -> DbType.POSTGRE_SQL;
            case ORACLE -> DbType.ORACLE;
            case SQLSERVER -> DbType.SQL_SERVER;
            default -> DbType.MYSQL;
        };
    }

    /** 元库 JDBC 驱动类名（spring.datasource.driver-class-name 未配置时使用）。 */
    public String defaultDriverClassName() {
        return switch (this) {
            case POSTGRESQL -> "org.postgresql.Driver";
            case ORACLE -> "oracle.jdbc.OracleDriver";
            case SQLSERVER -> "com.microsoft.sqlserver.jdbc.SQLServerDriver";
            default -> "com.mysql.cj.jdbc.Driver";
        };
    }

    /**
     * 从 JDBC URL 识别元库方言；可通过 {@code easybi.metadata.jdbc-vendor} 覆盖。
     */
    public static MetadataDatabaseVendor fromJdbcUrl(String jdbcUrl) {
        if (jdbcUrl == null || jdbcUrl.isBlank()) {
            return MYSQL;
        }
        String u = jdbcUrl.trim().toLowerCase(Locale.ROOT);
        if (u.startsWith("jdbc:postgresql:") || u.startsWith("jdbc:postgres:")) {
            return POSTGRESQL;
        }
        if (u.startsWith("jdbc:mysql:") || u.startsWith("jdbc:mariadb:")) {
            return MYSQL;
        }
        if (u.startsWith("jdbc:oracle:")) {
            return ORACLE;
        }
        if (u.startsWith("jdbc:sqlserver:") || u.startsWith("jdbc:microsoft:sqlserver:")) {
            return SQLSERVER;
        }
        throw new IllegalStateException(
                "元库 JDBC URL 暂不支持自动 Flyway 迁移: " + jdbcUrl
                        + "。当前内置 mysql/mariadb/postgresql/oracle/sqlserver 脚本（db/migration/<vendor>/）。"
                        + " 请改用受支持数据库，或手工执行脚本后以 spring.flyway.baseline-on-migrate 启动。");
    }

    public static MetadataDatabaseVendor parseOverride(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String v = raw.trim().toLowerCase(Locale.ROOT);
        return switch (v) {
            case "mysql", "mariadb" -> MYSQL;
            case "postgresql", "postgres", "pg" -> POSTGRESQL;
            case "oracle" -> ORACLE;
            case "sqlserver", "mssql", "sql-server" -> SQLSERVER;
            default -> throw new IllegalStateException("Unknown easybi.metadata.jdbc-vendor: " + raw);
        };
    }
}
