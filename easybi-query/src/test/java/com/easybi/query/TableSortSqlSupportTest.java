package com.easybi.query;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TableSortSqlSupportTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void appendOrderBy_usesDisplayNameAlias() throws Exception {
        var config = mapper.readTree("""
                {"tableSort":{"field":"销售额","order":"desc"},
                 "dimensions":[{"field_name":"region","display_name":"地区"}],
                 "measures":[{"field_name":"amount","alias":"销售额"}]}
                """);
        String sql = TableSortSqlSupport.appendOrderBy(
                "SELECT `region` AS `地区`, sum(`amount`) AS `销售额` FROM t GROUP BY 1",
                config,
                config.path("dimensions"),
                config.path("measures"));
        assertTrue(sql.contains("ORDER BY `销售额` DESC"), sql);
    }

    @Test
    void appendOrderBy_skipsWhenFieldUnknown() throws Exception {
        var config = mapper.readTree("""
                {"tableSort":{"field":"missing","order":"asc"},
                 "dimensions":[{"field_name":"region"}],
                 "measures":[]}
                """);
        String base = "SELECT `region` AS `region` FROM t";
        String sql = TableSortSqlSupport.appendOrderBy(
                base, config, config.path("dimensions"), config.path("measures"));
        assertFalse(sql.contains("ORDER BY"));
    }
}
