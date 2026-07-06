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

    @Test
    void migratesTabWidgetIdsToNestedWidgets() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w-chart","type":"chart","refId":"c1","x":0,"y":0,"w":6,"h":4},
                  {"id":"tab1","type":"tab","x":0,"y":4,"w":12,"h":8,
                   "config":{"tabs":[{"key":"t1","label":"Tab1","widgetIds":["w-chart"]}]}}
                ]}
                """);
        var norm = DashboardConfigNormalizer.normalizeLayout(layout, mapper);
        assertEquals(1, norm.path("widgets").size());
        var tab = norm.path("widgets").get(0);
        assertEquals("tab1", tab.path("id").asText());
        var pane = tab.path("config").path("tabs").get(0);
        assertFalse(pane.has("widgetIds"));
        assertEquals(1, pane.path("widgets").size());
        assertEquals("w-chart", pane.path("widgets").get(0).path("id").asText());
    }
}
