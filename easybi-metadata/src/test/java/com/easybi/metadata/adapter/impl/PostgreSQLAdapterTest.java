package com.easybi.metadata.adapter.impl;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PostgreSQLAdapterTest {

    @Test
    void reportsPostgresqlType() {
        assertEquals(DataSourceType.POSTGRESQL, new PostgreSQLAdapter().getType());
    }

    @Test
    void connectionConfigBuildsPostgresJdbcUrlAndDriver() {
        ConnectionConfig config = new ConnectionConfig(
                DataSourceType.POSTGRESQL,
                "db.example.com",
                5432,
                "analytics",
                "bi",
                "secret",
                "public",
                null,
                null,
                null,
                null,
                null);

        assertEquals("jdbc:postgresql://db.example.com:5432/analytics", config.jdbcUrl());
        assertEquals("org.postgresql.Driver", config.driverClassName());
        assertEquals(DataSourceType.POSTGRESQL, config.effectiveSqlDialect());
    }
}
