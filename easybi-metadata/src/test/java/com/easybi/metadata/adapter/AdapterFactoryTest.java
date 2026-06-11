package com.easybi.metadata.adapter;

import com.easybi.common.enums.DataSourceType;
import com.easybi.metadata.adapter.impl.GenericJdbcAdapter;
import com.easybi.metadata.adapter.impl.MySQLAdapter;
import com.easybi.metadata.adapter.impl.OracleAdapter;
import com.easybi.metadata.adapter.impl.PostgreSQLAdapter;
import com.easybi.metadata.adapter.impl.SqlServerAdapter;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;

class AdapterFactoryTest {

    private final AdapterFactory factory = new AdapterFactory();

    @Test
    void resolvesBuiltInAdapters() {
        assertInstanceOf(MySQLAdapter.class, factory.getAdapter(DataSourceType.MYSQL));
        assertInstanceOf(PostgreSQLAdapter.class, factory.getAdapter(DataSourceType.POSTGRESQL));
        assertInstanceOf(OracleAdapter.class, factory.getAdapter(DataSourceType.ORACLE));
        assertInstanceOf(SqlServerAdapter.class, factory.getAdapter(DataSourceType.SQLSERVER));
        assertInstanceOf(GenericJdbcAdapter.class, factory.getAdapter(DataSourceType.JDBC));
    }

    @Test
    void resolvesBySourceTypeCode() {
        assertEquals(DataSourceType.MYSQL, factory.getAdapter("mysql").getType());
        assertEquals(DataSourceType.JDBC, factory.getAdapter("jdbc").getType());
    }

    @Test
    void rejectsUnknownSourceTypeCode() {
        assertThrows(IllegalArgumentException.class, () -> factory.getAdapter("unknown-vendor"));
    }
}
