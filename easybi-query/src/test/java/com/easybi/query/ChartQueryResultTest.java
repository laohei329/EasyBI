package com.easybi.query;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ChartQueryResultTest {

    @Test
    void withErrorHasEmptyData() {
        ChartQueryResult r = ChartQueryResult.withError("c1", "Invalid chart type");
        assertEquals("c1", r.chartId());
        assertEquals("Invalid chart type", r.error());
        assertTrue(r.columns().isEmpty());
        assertTrue(r.rows().isEmpty());
        assertEquals(0, r.queryTimeMs());
    }

    @Test
    void successHasNoError() {
        ChartQueryResult r = ChartQueryResult.success("c1", java.util.List.of("a"), java.util.List.of(), 12, false);
        assertNull(r.error());
        assertEquals(12, r.queryTimeMs());
    }

    @Test
    void successIncludesRowMetadata() {
        ChartQueryResult r = ChartQueryResult.success(
                "c1",
                java.util.List.of("a"),
                java.util.List.of(java.util.Map.of("a", 1)),
                8,
                false,
                "SELECT a FROM t LIMIT 100",
                100,
                false);
        assertEquals(1, r.rowCount());
        assertEquals(100, r.rowLimit());
        assertTrue(!r.truncated());
    }

    @Test
    void truncatedOnlyWhenProbeExceedsLimit() {
        java.util.List<java.util.Map<String, Object>> rows = new java.util.ArrayList<>();
        for (int i = 0; i < 50; i++) {
            rows.add(java.util.Map.of("a", i));
        }
        ChartQueryResult exact = ChartQueryResult.success("c1", java.util.List.of("a"), rows, 5, false, null, 50, false);
        assertEquals(50, exact.rowCount());
        assertTrue(!exact.truncated());

        java.util.List<java.util.Map<String, Object>> probe = new java.util.ArrayList<>(rows);
        probe.add(java.util.Map.of("a", 99));
        ChartQueryResult cut = ChartQueryResult.success(
                "c1", java.util.List.of("a"), probe.subList(0, 50), 5, false, null, 50, true);
        assertEquals(50, cut.rowCount());
        assertTrue(cut.truncated());
    }
}
