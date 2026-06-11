package com.easybi.query;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ChartConfigNormalizerTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void prunesForeignBarStyleOnLine() throws Exception {
        var config = mapper.readTree("""
                {"chartType":"line",
                 "dimensions":[{"field_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum"}],
                 "barStyle":{"orientation":"horizontal"}}
                """);
        var norm = ChartConfigNormalizer.normalize(config, "line");
        assertFalse(norm.has("barStyle"));
        assertEquals("line", norm.path("chartType").asText());
    }

    @Test
    void stripsEmptySlotsAndOrphanPivotFields() throws Exception {
        var bar = mapper.readTree("""
                {"chartType":"bar",
                 "dimensions":[{"field_name":"x"},{"field_name":""}],
                 "measures":[{"field_name":"m","aggregation":"sum"}],
                 "rows":[{"field_name":"orphan"}]}
                """);
        var normBar = ChartConfigNormalizer.normalize(bar, "bar");
        assertEquals(1, normBar.path("dimensions").size());
        assertFalse(normBar.has("rows"));

        var pivot = mapper.readTree("""
                {"chartType":"pivot",
                 "rows":[{"field_name":"r"}],
                 "columns":[{"field_name":"c"}],
                 "measures":[{"field_name":"v","aggregation":"sum"}],
                 "series":[{"field_name":"orphan"}]}
                """);
        var normPivot = ChartConfigNormalizer.normalize(pivot, "pivot");
        assertEquals(1, normPivot.path("rows").size());
        assertFalse(normPivot.has("series"));
    }

    @Test
    void prunesKpiForeignFields() throws Exception {
        var config = mapper.readTree("""
                {"chartType":"kpi",
                 "dimensions":[{"field_name":""}],
                 "measures":[{"field_name":"sales","aggregation":"sum"}],
                 "barStyle":{"orientation":"vertical"},
                 "comboSeries":[{"measureIndex":0,"chartType":"line"}],
                 "series":[{"field_name":"orphan"}]}
                """);
        var norm = ChartConfigNormalizer.normalize(config, "kpi");
        assertFalse(norm.has("barStyle"));
        assertFalse(norm.has("comboSeries"));
        assertFalse(norm.has("series"));
        assertEquals(0, norm.path("dimensions").size());
    }

    @Test
    void syncsChartTypeFromArgument() throws Exception {
        var config = mapper.readTree("""
                {"chartType":"line",
                 "dimensions":[{"field_name":"region"}],
                 "measures":[{"field_name":"amount","aggregation":"sum"}]}
                """);
        var norm = ChartConfigNormalizer.normalize(config, "bar");
        assertEquals("bar", norm.path("chartType").asText());
    }
}
