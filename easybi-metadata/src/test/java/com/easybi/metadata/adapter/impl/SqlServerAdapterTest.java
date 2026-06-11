package com.easybi.metadata.adapter.impl;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SqlServerAdapterTest {

    @Test
    void reportsSqlServerType() {
        assertEquals(DataSourceType.SQLSERVER, new SqlServerAdapter().getType());
    }

    @Test
    void jdbcConfigWithSqlServerDialectUsesCustomUrlAndDriver() {
        ConnectionConfig config = new ConnectionConfig(
                DataSourceType.JDBC,
                null,
                0,
                null,
                "sa",
                "secret",
                "dbo",
                null,
                null,
                "jdbc:sqlserver://sql.example.com:1433;databaseName=easybi",
                "com.microsoft.sqlserver.jdbc.SQLServerDriver",
                DataSourceType.SQLSERVER);

        assertEquals("jdbc:sqlserver://sql.example.com:1433;databaseName=easybi", config.jdbcUrl());
        assertEquals("com.microsoft.sqlserver.jdbc.SQLServerDriver", config.driverClassName());
        assertEquals(DataSourceType.SQLSERVER, config.effectiveSqlDialect());
    }
}
