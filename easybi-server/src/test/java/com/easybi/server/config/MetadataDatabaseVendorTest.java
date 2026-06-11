package com.easybi.server.config;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class MetadataDatabaseVendorTest {

    @Test
    void detectsAllSupportedVendors() {
        assertEquals(MetadataDatabaseVendor.MYSQL,
                MetadataDatabaseVendor.fromJdbcUrl("jdbc:mysql://localhost:3306/easybi"));
        assertEquals(MetadataDatabaseVendor.POSTGRESQL,
                MetadataDatabaseVendor.fromJdbcUrl("jdbc:postgresql://localhost:5432/easybi"));
        assertEquals(MetadataDatabaseVendor.ORACLE,
                MetadataDatabaseVendor.fromJdbcUrl("jdbc:oracle:thin:@//localhost:1521/FREEPDB1"));
        assertEquals(MetadataDatabaseVendor.SQLSERVER,
                MetadataDatabaseVendor.fromJdbcUrl("jdbc:sqlserver://localhost:1433;databaseName=easybi"));
        assertEquals(MetadataDatabaseVendor.SQLSERVER,
                MetadataDatabaseVendor.fromJdbcUrl("jdbc:microsoft:sqlserver://localhost:1433;databaseName=easybi"));
    }

    @Test
    void blankUrlDefaultsToMysql() {
        assertEquals(MetadataDatabaseVendor.MYSQL, MetadataDatabaseVendor.fromJdbcUrl(null));
        assertEquals(MetadataDatabaseVendor.MYSQL, MetadataDatabaseVendor.fromJdbcUrl("  "));
    }

    @Test
    void parseOverrideAliases() {
        assertEquals(MetadataDatabaseVendor.MYSQL, MetadataDatabaseVendor.parseOverride("mariadb"));
        assertEquals(MetadataDatabaseVendor.POSTGRESQL, MetadataDatabaseVendor.parseOverride("pg"));
        assertEquals(MetadataDatabaseVendor.ORACLE, MetadataDatabaseVendor.parseOverride("oracle"));
        assertEquals(MetadataDatabaseVendor.SQLSERVER, MetadataDatabaseVendor.parseOverride("mssql"));
        assertEquals(MetadataDatabaseVendor.SQLSERVER, MetadataDatabaseVendor.parseOverride("sql-server"));
    }

    @Test
    void defaultDriverClassNames() {
        assertEquals("com.mysql.cj.jdbc.Driver", MetadataDatabaseVendor.MYSQL.defaultDriverClassName());
        assertEquals("oracle.jdbc.OracleDriver", MetadataDatabaseVendor.ORACLE.defaultDriverClassName());
        assertEquals("com.microsoft.sqlserver.jdbc.SQLServerDriver",
                MetadataDatabaseVendor.SQLSERVER.defaultDriverClassName());
    }

    @Test
    void rejectsUnsupportedVendor() {
        assertThrows(IllegalStateException.class,
                () -> MetadataDatabaseVendor.fromJdbcUrl("jdbc:h2:mem:easybi"));
    }
}
