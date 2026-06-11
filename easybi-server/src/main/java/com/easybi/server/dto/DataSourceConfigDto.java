package com.easybi.server.dto;

/**
 * 数据源连接配置（API 请求/响应，密码仅在创建/更新时明文传入）。
 * <p>
 * MySQL/PostgreSQL：填 host/port/database；通用 JDBC：填 jdbcUrl + driverClassName + sqlDialect（mysql/postgresql/oracle/sqlserver）。
 */
public record DataSourceConfigDto(
        String host,
        Integer port,
        String database,
        String username,
        String password,
        String schema,
        String jdbcUrl,
        String driverClassName,
        /** 通用 JDBC 时图表 SQL 方言：mysql | postgresql */
        String sqlDialect
) {
}
