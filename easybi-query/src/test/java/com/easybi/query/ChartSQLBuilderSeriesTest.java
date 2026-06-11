package com.easybi.query;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertTrue;

class ChartSQLBuilderSeriesTest {

    private final ObjectMapper mapper = new ObjectMapper();
    private final ChartSQLBuilder builder = new ChartSQLBuilder();

    @Test
    void groupsByCategoryAndSeriesDimensions() throws Exception {
        var config = mapper.readTree("""
                {"dimensions":[{"field_name":"order_date","display_name":"order_date"}],
                 "series":[{"field_name":"region","display_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum","alias":"amount"}]}
                """);
        String sql = builder.build(
                "SELECT * FROM demo_orders",
                config,
                "line",
                Set.of("order_date", "region", "amount"));
        assertTrue(sql.contains("`order_date`"));
        assertTrue(sql.contains("`region`"));
        assertTrue(sql.contains("GROUP BY 1, 2"));
        assertTrue(sql.contains("sum(`amount`)"));
    }
}
