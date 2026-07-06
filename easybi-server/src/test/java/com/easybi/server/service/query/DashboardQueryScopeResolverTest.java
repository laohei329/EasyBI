package com.easybi.server.service.query;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class DashboardQueryScopeResolverTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void hidesChartsInInactiveTabPane() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"tab1","type":"tab","config":{"tabs":[
                    {"key":"a","label":"A"},
                    {"key":"b","label":"B","widgets":[
                      {"id":"w-hidden","type":"chart","refId":"c1"}
                    ]}
                  ]}}
                ]}
                """);
        var visible = DashboardQueryScopeResolver.resolveVisibleChartWidgetIds(
                layout, Map.of("tab1", "a"), null, null);
        assertFalse(visible.contains("w-hidden"));
    }

    @Test
    void hidesNestedChartWhenOuterPaneInactive() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"outer","type":"tab","config":{"tabs":[
                    {"key":"active","label":"Active","widgets":[
                      {"id":"inner","type":"tab","config":{"tabs":[
                        {"key":"in-a","label":"In A","widgets":[
                          {"id":"w-nested","type":"chart","refId":"c1"}
                        ]},
                        {"key":"in-b","label":"In B"}
                      ]}}
                    ]},
                    {"key":"inactive","label":"Inactive"}
                  ]}}
                ]}
                """);
        var visible = DashboardQueryScopeResolver.resolveVisibleChartWidgetIds(
                layout, Map.of("outer", "inactive"), null, null);
        assertFalse(visible.contains("w-nested"));
    }

    @Test
    void intersectsClientWidgetIdsWithServerScope() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w1","type":"chart","refId":"c1"},
                  {"id":"tab1","type":"tab","config":{"tabs":[
                    {"key":"a","label":"A"},
                    {"key":"b","label":"B","widgets":[
                      {"id":"w-hidden","type":"chart","refId":"c2"}
                    ]}
                  ]}}
                ]}
                """);
        var effective = DashboardQueryScopeResolver.resolveEffectiveWidgetIds(
                layout,
                List.of("w1", "w-hidden"),
                Map.of("tab1", "a"),
                null,
                null);
        assertEquals(List.of("w1"), effective);
    }

    @Test
    void usesMobileRootsWhenViewportNarrow() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w-d","type":"chart","refId":"c-d"}
                ],
                 "mobile":{"widgets":[
                  {"id":"w-m","type":"chart","refId":"c-m"}
                ]}}
                """);
        var mobile = DashboardQueryScopeResolver.resolveVisibleChartWidgetIds(
                layout, Map.of(), 400, null);
        assertTrue(mobile.contains("w-m"));
        assertFalse(mobile.contains("w-d"));
    }

    @Test
    void resolvesVisibleFilterWidgetsByTab() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"tab1","type":"tab","config":{"tabs":[
                    {"key":"a","label":"A","widgets":[
                      {"id":"f-active","type":"filter","config":{"fieldName":"region","datasetId":"ds1"}}
                    ]},
                    {"key":"b","label":"B","widgets":[
                      {"id":"f-hidden","type":"filter","config":{"fieldName":"city","datasetId":"ds1"}}
                    ]}
                  ]}}
                ]}
                """);
        var visible = DashboardQueryScopeResolver.resolveVisibleFilterWidgetIds(
                layout, Map.of("tab1", "a"), null, null);
        assertTrue(visible.contains("f-active"));
        assertFalse(visible.contains("f-hidden"));
    }
}
