package com.easybi.server.config;

import org.springframework.core.env.Environment;

import java.sql.Connection;
import java.sql.DriverManager;
import java.util.Arrays;

/**
 * dev 环境：启动前校验元库 JDBC 可连接（库须预先创建并迁移，不自动建库）。
 */
public final class DevDatabaseBootstrap {

    private DevDatabaseBootstrap() {
    }

    public static void run(Environment environment) {
        if (!isDevProfile(environment)) {
            return;
        }
        if (!environment.getProperty("easybi.datasource.bootstrap.enabled", Boolean.class, true)) {
            return;
        }

        String jdbcUrl = environment.getProperty("spring.datasource.url");
        String username = environment.getProperty("spring.datasource.username");
        String password = environment.getProperty("spring.datasource.password");
        String driverClass = environment.getProperty("spring.datasource.driver-class-name");

        if (jdbcUrl == null || jdbcUrl.isBlank()
                || username == null || username.isBlank()
                || password == null || password.isBlank()) {
            return;
        }

        jdbcUrl = jdbcUrl.trim();
        MetadataDatabaseVendor vendor;
        try {
            MetadataDatabaseVendor override =
                    MetadataDatabaseVendor.parseOverride(
                            environment.getProperty("easybi.metadata.jdbc-vendor"));
            vendor = override != null
                    ? override
                    : MetadataDatabaseVendor.fromJdbcUrl(jdbcUrl);
        } catch (IllegalStateException e) {
            throw new IllegalStateException("[EasyBI] 元库 JDBC 配置无效: " + e.getMessage(), e);
        }

        System.out.println("[EasyBI] dev 元库校验: vendor=" + vendor.folder()
                + ", user=" + username + ", url=" + jdbcUrl);

        try {
            loadDriver(driverClass, vendor);
            assertMetadataDatabaseReachable(jdbcUrl, username, password);
            System.out.println("[EasyBI] 元库连接校验通过");
        } catch (Exception e) {
            throw new IllegalStateException(
                    "[EasyBI] 元数据库不可用（请先创建库并执行 Flyway：scripts/init-db.ps1 或 sql/local-dev-mysql-setup.sql）。"
                            + " 原因: " + e.getMessage(),
                    e);
        }
    }

    private static void assertMetadataDatabaseReachable(String jdbcUrl, String username, String password)
            throws java.sql.SQLException {
        try (Connection ignored = DriverManager.getConnection(jdbcUrl, username, password)) {
            // connection OK => database/schema exists and credentials work
        }
    }

    private static void loadDriver(String driverClass, MetadataDatabaseVendor vendor)
            throws ClassNotFoundException {
        if (driverClass != null && !driverClass.isBlank()) {
            Class.forName(driverClass.trim());
            return;
        }
        Class.forName(switch (vendor) {
            case POSTGRESQL -> "org.postgresql.Driver";
            case ORACLE -> "oracle.jdbc.OracleDriver";
            case SQLSERVER -> "com.microsoft.sqlserver.jdbc.SQLServerDriver";
            default -> "com.mysql.cj.jdbc.Driver";
        });
    }

    private static boolean isDevProfile(Environment environment) {
        if (Arrays.asList(environment.getActiveProfiles()).contains("prod")) {
            return false;
        }
        if (Arrays.asList(environment.getActiveProfiles()).contains("dev")) {
            return true;
        }
        String active = environment.getProperty("spring.profiles.active", "dev");
        if (active.contains("${")) {
            return false;
        }
        if (active.contains("prod")) {
            return false;
        }
        return Arrays.stream(active.split(",")).map(String::trim).anyMatch("dev"::equals)
                || active.isBlank();
    }
}
