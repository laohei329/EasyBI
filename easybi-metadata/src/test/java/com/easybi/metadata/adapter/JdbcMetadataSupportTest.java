package com.easybi.metadata.adapter;

import com.easybi.metadata.adapter.model.ColumnVO;
import com.easybi.metadata.adapter.model.SchemaVO;
import com.easybi.metadata.adapter.model.TableVO;
import org.junit.jupiter.api.Test;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JdbcMetadataSupportTest {

    private static Connection openH2() throws Exception {
        Connection conn = DriverManager.getConnection(
                "jdbc:h2:mem:easybi_meta;DB_CLOSE_DELAY=-1;MODE=MySQL", "sa", "");
        try (Statement st = conn.createStatement()) {
            st.execute("CREATE TABLE IF NOT EXISTS demo_orders (id INT PRIMARY KEY, amount DECIMAL(10,2) NOT NULL)");
        }
        return conn;
    }

    @Test
    void fetchSchemasTablesColumns_onH2() throws Exception {
        try (Connection conn = openH2()) {
            List<SchemaVO> schemas = JdbcMetadataSupport.fetchSchemas(conn);
            assertFalse(schemas.isEmpty());

            String schemaName = schemas.stream()
                    .map(SchemaVO::name)
                    .filter(name -> !"INFORMATION_SCHEMA".equalsIgnoreCase(name))
                    .findFirst()
                    .orElseThrow();

            List<TableVO> tables = JdbcMetadataSupport.fetchTables(conn, schemaName);
            assertTrue(tables.stream().anyMatch(t -> "DEMO_ORDERS".equalsIgnoreCase(t.name())));

            List<ColumnVO> columns = JdbcMetadataSupport.fetchColumns(conn, schemaName, "DEMO_ORDERS");
            assertTrue(columns.stream().anyMatch(c -> "ID".equalsIgnoreCase(c.name())));
            assertTrue(columns.stream().anyMatch(c -> "AMOUNT".equalsIgnoreCase(c.name())));
            ColumnVO amount = columns.stream()
                    .filter(c -> "AMOUNT".equalsIgnoreCase(c.name()))
                    .findFirst()
                    .orElseThrow();
            assertFalse(amount.nullable());
        }
    }

    @Test
    void fetchSchemas_excludesKnownSystemSchemas() throws Exception {
        try (Connection conn = openH2()) {
            List<SchemaVO> schemas = JdbcMetadataSupport.fetchSchemas(conn);
            assertTrue(schemas.stream().noneMatch(s -> "INFORMATION_SCHEMA".equalsIgnoreCase(s.name())));
            assertTrue(schemas.stream().noneMatch(s -> "mysql".equalsIgnoreCase(s.name())));
        }
    }

    @Test
    void genericJdbcAdapter_readsSameMetadata() throws Exception {
        try (Connection conn = openH2()) {
            // reuse seeded H2; table created in openH2()
        }
        var config = new com.easybi.metadata.adapter.model.ConnectionConfig(
                com.easybi.common.enums.DataSourceType.JDBC,
                null,
                0,
                null,
                "sa",
                "",
                "PUBLIC",
                null,
                null,
                "jdbc:h2:mem:easybi_meta;DB_CLOSE_DELAY=-1;MODE=MySQL",
                "org.h2.Driver",
                null);
        var adapter = new com.easybi.metadata.adapter.impl.GenericJdbcAdapter();
        assertFalse(adapter.fetchSchemas(config).isEmpty());
        assertTrue(adapter.fetchTables(config, "PUBLIC").stream()
                .anyMatch(t -> "DEMO_ORDERS".equalsIgnoreCase(t.name())));
    }
}
