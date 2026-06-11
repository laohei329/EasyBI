package com.easybi.metadata.adapter.impl;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class OracleAdapterTest {

    @Test
    void reportsOracleType() {
        assertEquals(DataSourceType.ORACLE, new OracleAdapter().getType());
    }

    @Test
    void jdbcConfigWithOracleDialectUsesCustomUrlAndDriver() {
        ConnectionConfig config = new ConnectionConfig(
                DataSourceType.JDBC,
                null,
                0,
                null,
                "easybi",
                "secret",
                "EASYBI",
                null,
                null,
                "jdbc:oracle:thin:@//oracle.example.com:1521/ORCLPDB1",
                "oracle.jdbc.OracleDriver",
                DataSourceType.ORACLE);

        assertEquals("jdbc:oracle:thin:@//oracle.example.com:1521/ORCLPDB1", config.jdbcUrl());
        assertEquals("oracle.jdbc.OracleDriver", config.driverClassName());
        assertEquals(DataSourceType.ORACLE, config.effectiveSqlDialect());
    }
}
