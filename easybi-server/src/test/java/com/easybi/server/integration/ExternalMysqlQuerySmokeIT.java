package com.easybi.server.integration;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.AdapterFactory;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import com.easybi.metadata.adapter.model.QueryOptions;
import com.easybi.metadata.adapter.pool.PooledConnection;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 外部 MySQL 查询冒烟（Testcontainers）。默认跳过；CI 可选 job 设置 {@code EASYBI_TESTCONTAINERS=true}。
 */
@Testcontainers
@EnabledIfEnvironmentVariable(named = "EASYBI_TESTCONTAINERS", matches = "true")
class ExternalMysqlQuerySmokeIT {

    @Container
    @SuppressWarnings("resource")
    static MySQLContainer<?> mysql = new MySQLContainer<>("mysql:8.0")
            .withDatabaseName("easybi")
            .withUsername("test")
            .withPassword("test");

    @Test
    void canExecuteSelectOneAgainstContainer() throws Exception {
        try (Connection connection = DriverManager.getConnection(
                mysql.getJdbcUrl(), mysql.getUsername(), mysql.getPassword());
             Statement statement = connection.createStatement();
             ResultSet rs = statement.executeQuery("SELECT 1 AS n")) {
            assertTrue(rs.next());
            assertEquals(1, rs.getInt("n"));
        }
    }

    @Test
    void mysqlAdapterExecutesSelectOneThroughMetadataLayer() throws Exception {
        ConnectionConfig config = new ConnectionConfig(
                DataSourceType.MYSQL,
                mysql.getHost(),
                mysql.getFirstMappedPort(),
                mysql.getDatabaseName(),
                mysql.getUsername(),
                mysql.getPassword(),
                null,
                1,
                30_000,
                null,
                null,
                null);
        var adapter = new AdapterFactory().getAdapter(DataSourceType.MYSQL);
        try (Connection jdbc = DriverManager.getConnection(
                mysql.getJdbcUrl(), mysql.getUsername(), mysql.getPassword());
             PooledConnection pooled = new PooledConnection(jdbc, "it-smoke")) {
            var result = adapter.executeQuery(pooled, "SELECT 1 AS n", QueryOptions.forQuery(config));
            assertEquals(1, result.rows().size());
            assertEquals(1, result.rows().get(0).get("n"));
        }
    }
}
