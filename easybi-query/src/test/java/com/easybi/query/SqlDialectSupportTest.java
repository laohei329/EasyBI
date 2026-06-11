package com.easybi.query;

import com.easybi.common.enums.DataSourceType;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SqlDialectSupportTest {

    @Test
    void resolvesOracleIdentifiers() {
        String sql = "SELECT `region`, SUM(`amount`) AS `销售额` FROM (SELECT 1) t LIMIT 1000";
        String resolved = SqlDialectSupport.resolveIdentifiers(sql, DataSourceType.ORACLE);
        assertEquals("SELECT \"region\", SUM(\"amount\") AS \"销售额\" FROM (SELECT 1) t LIMIT 1000", resolved);
    }

    @Test
    void resolvesSqlServerIdentifiers() {
        String sql = "SELECT `region` FROM (SELECT 1) t";
        String resolved = SqlDialectSupport.resolveIdentifiers(sql, DataSourceType.SQLSERVER);
        assertEquals("SELECT [region] FROM (SELECT 1) t", resolved);
    }

    @Test
    void hasRowLimitDetectsDialectClauses() {
        assertTrue(SqlDialectSupport.hasRowLimit("SELECT 1 LIMIT 10"));
        assertTrue(SqlDialectSupport.hasRowLimit("SELECT 1 FETCH FIRST 10 ROWS ONLY"));
        assertTrue(SqlDialectSupport.hasRowLimit("SELECT TOP 50 * FROM t"));
        assertFalse(SqlDialectSupport.hasRowLimit("SELECT 1 FROM t"));
    }

    @Test
    void appendRowLimitForOracleAndSqlServer() {
        String base = "SELECT 1 FROM t";
        assertTrue(SqlDialectSupport.appendRowLimit(base, DataSourceType.ORACLE, 100)
                .endsWith("FETCH FIRST 100 ROWS ONLY"));
        assertTrue(SqlDialectSupport.appendRowLimit(base, DataSourceType.SQLSERVER, 50)
                .startsWith("SELECT TOP 50"));
        assertEquals("SELECT 1 FROM t LIMIT 10",
                SqlDialectSupport.appendRowLimit(base, DataSourceType.MYSQL, 10));
    }

    @Test
    void enforceMaxRowLimit_tightensExistingLimit() {
        String sql = "SELECT a FROM t LIMIT 1000";
        assertEquals("SELECT a FROM t LIMIT 500",
                SqlDialectSupport.enforceMaxRowLimit(sql, DataSourceType.MYSQL, 500));
    }

    @Test
    void enforceMaxRowLimit_keepsLowerExistingLimit() {
        String sql = "SELECT a FROM t LIMIT 100";
        assertEquals(sql, SqlDialectSupport.enforceMaxRowLimit(sql, DataSourceType.MYSQL, 500));
    }

    @Test
    void enforceMaxRowLimit_tightensEmbeddedPreviewLimit() {
        String sql = "SELECT * FROM orders LIMIT 1000000";
        assertEquals("SELECT * FROM orders LIMIT 100",
                SqlDialectSupport.enforceMaxRowLimit(sql, DataSourceType.MYSQL, 100));
    }
}
