package com.easybi.server.validation.layout;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class DashboardConfigNormalizerTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void syncsChartTypeOnNormalize() throws Exception {
        var config = mapper.readTree("""
                {"chartType":"bar",
                 "dimensions":[{"field_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum"}],
                 "barStyle":{"orientation":"horizontal"}}
                """);
        var norm = DashboardConfigNormalizer.normalizeChart("line", config, mapper);
        assertEquals("line", norm.chartType());
        assertEquals("line", norm.config().path("chartType").asText());
        assertFalse(norm.config().has("barStyle"));
    }

    @Test
    void defaultsRangeFilterVariant() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[{"id":"w1","type":"filter","x":0,"y":0,"w":4,"h":2,
                  "config":{"fieldName":"amount","filterType":"range","rangeMin":0,"rangeMax":100}}]}
                """);
        var norm = DashboardConfigNormalizer.normalizeLayout(layout, mapper);
        var cfg = norm.path("widgets").get(0).path("config");
        assertEquals("range", cfg.path("filterType").asText());
        assertEquals("input", cfg.path("rangeVariant").asText());
        assertFalse(cfg.has("options"));
    }
}
