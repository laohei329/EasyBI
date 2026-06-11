package com.easybi.query;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertTrue;

class ChartSQLBuilderPivotTest {

    private final ChartSQLBuilder builder = new ChartSQLBuilder();
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void buildsGroupByOnRowsAndColumns() throws Exception {
        var config = mapper.readTree("""
                {"rows":[{"field_name":"region","display_name":"region"}],
                 "columns":[{"field_name":"product","display_name":"product"}],
                 "measures":[{"field_name":"amount","aggregation":"sum","alias":"amount"}]}
                """);
        String sql = builder.build("SELECT * FROM demo_orders", config, "pivot", Set.of("region", "product", "amount"));
        assertTrue(sql.contains("GROUP BY"));
        assertTrue(sql.contains("`region`"));
        assertTrue(sql.contains("`product`"));
        assertTrue(sql.contains("sum("));
    }
}
