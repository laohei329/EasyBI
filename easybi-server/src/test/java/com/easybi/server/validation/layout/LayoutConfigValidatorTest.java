package com.easybi.server.validation.layout;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class LayoutConfigValidatorTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void acceptsValidFilterAndTab() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w1","type":"filter","x":0,"y":0,"w":4,"h":2,
                   "config":{"fieldName":"region","datasetId":"ds1","filterType":"range","rangeVariant":"slider"}},
                  {"id":"w2","type":"tab","x":0,"y":2,"w":12,"h":1,
                   "config":{"tabs":[{"key":"t1","label":"?1","widgets":[]}]}}
                ]}
                """);
        assertDoesNotThrow(() -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsFilterWithoutFieldName() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[{"id":"w1","type":"filter","x":0,"y":0,"w":4,"h":2,"config":{"filterType":"select"}}]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsFilterWithoutDatasetId() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[{"id":"w1","type":"filter","x":0,"y":0,"w":4,"h":2,
                 "config":{"fieldName":"region","filterType":"select"}}]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsUnknownWidgetType() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[{"id":"w1","type":"unknown","x":0,"y":0,"w":4,"h":2}]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsImageWidgetWithInternalUrl() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[{"id":"w1","type":"image","x":0,"y":0,"w":4,"h":4,
                 "config":{"url":"http://127.0.0.1/logo.png"}}]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsWebWidgetWithLocalhostUrl() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[{"id":"w1","type":"web","x":0,"y":0,"w":8,"h":8,
                 "config":{"url":"http://localhost/internal"}}]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void acceptsTabWithNestedWidgetsWithoutWidgetIds() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"tab1","type":"tab","x":0,"y":0,"w":12,"h":8,
                   "config":{"tabs":[{"key":"t1","label":"Tab1","widgets":[
                     {"id":"w-chart","type":"chart","refId":"c1","x":0,"y":0,"w":6,"h":4}
                   ]}]}}
                ]}
                """);
        assertDoesNotThrow(() -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void acceptsMobileWidgetsLayout() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[],
                 "mobile":{"widgets":[
                   {"id":"m1","type":"text","x":0,"y":0,"w":12,"h":2,"config":{"content":"hi"}}
                 ]}}
                """);
        assertDoesNotThrow(() -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsTabWithLegacyWidgetIds() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"tab1","type":"tab","x":0,"y":0,"w":12,"h":2,
                   "config":{"tabs":[{"key":"t1","label":"?1","widgetIds":["ghost"]}]}}
                ]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsLinkageCycle() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w1","type":"chart","refId":"c1","x":0,"y":0,"w":6,"h":6,
                   "linkageOutput":[{"sourceWidgetId":"w1","sourceFieldId":"region","targetWidgetId":"w2","targetFieldId":"region"}]},
                  {"id":"w2","type":"chart","refId":"c2","x":6,"y":0,"w":6,"h":6,
                   "linkageOutput":[{"sourceWidgetId":"w2","sourceFieldId":"region","targetWidgetId":"w1","targetFieldId":"region"}]}
                ]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsLinkageWithMismatchedSourceWidgetId() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w1","type":"chart","refId":"c1","x":0,"y":0,"w":6,"h":6,
                   "linkageOutput":[{"sourceWidgetId":"w2","sourceFieldId":"region","targetWidgetId":"w2","targetFieldId":"region"}]},
                  {"id":"w2","type":"chart","refId":"c2","x":6,"y":0,"w":6,"h":6}
                ]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsLinkageWithInvalidTargetFieldId() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w1","type":"chart","refId":"c1","x":0,"y":0,"w":6,"h":6,
                   "linkageOutput":[{"sourceWidgetId":"w1","sourceFieldId":"region","targetWidgetId":"w2","targetFieldId":"bad;field"}]},
                  {"id":"w2","type":"chart","refId":"c2","x":6,"y":0,"w":6,"h":6}
                ]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void acceptsLinkageToTabNestedChart() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w1","type":"chart","refId":"c1","x":0,"y":0,"w":6,"h":6,
                   "linkageOutput":[{"sourceWidgetId":"w1","sourceFieldId":"region","targetWidgetId":"w-nested","targetFieldId":"product"}]},
                  {"id":"tab1","type":"tab","x":0,"y":6,"w":12,"h":8,
                   "config":{"tabs":[{"key":"t1","label":"Tab1","widgets":[
                     {"id":"w-nested","type":"chart","refId":"c2","x":0,"y":0,"w":6,"h":4}
                   ]}]}}
                ]}
                """);
        assertDoesNotThrow(() -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsExplicitLinkageScopeWithoutRules() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w1","type":"chart","refId":"c1","x":0,"y":0,"w":6,"h":6,
                   "linkageScope":"explicit"},
                  {"id":"w2","type":"chart","refId":"c2","x":6,"y":0,"w":6,"h":6}
                ]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsInvalidLinkageScope() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w1","type":"chart","refId":"c1","x":0,"y":0,"w":6,"h":6,
                   "linkageScope":"custom"}
                ]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void acceptsFilterTargetChartIdsByChartRefId() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w1","type":"chart","refId":"c1","x":0,"y":0,"w":6,"h":6},
                  {"id":"f1","type":"filter","x":0,"y":6,"w":4,"h":2,
                   "config":{"fieldName":"region","datasetId":"ds1","targetChartIds":["c1"]}}
                ]}
                """);
        assertDoesNotThrow(() -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsOverlappingWidgetsInGridMode() throws Exception {
        var layout = mapper.readTree("""
                {"positionMode":"grid","grid":{"cols":12},
                 "widgets":[
                  {"id":"w1","type":"text","x":0,"y":0,"w":6,"h":2,"config":{"content":"a"}},
                  {"id":"w2","type":"text","x":2,"y":0,"w":6,"h":2,"config":{"content":"b"}}
                ]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsWidgetExceedingGridCols() throws Exception {
        var layout = mapper.readTree("""
                {"positionMode":"grid","grid":{"cols":12},
                 "widgets":[{"id":"w1","type":"text","x":8,"y":0,"w":6,"h":2,"config":{"content":"a"}}]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void skipsGridGeometryInFreeMode() throws Exception {
        var layout = mapper.readTree("""
                {"positionMode":"free",
                 "widgets":[
                  {"id":"w1","type":"text","x":0,"y":0,"w":6,"h":2,"config":{"content":"a"}},
                  {"id":"w2","type":"text","x":2,"y":0,"w":6,"h":2,"config":{"content":"b"}}
                ]}
                """);
        assertDoesNotThrow(() -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsFilterCascadeFromNonFilter() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"w1","type":"chart","refId":"c1","x":0,"y":0,"w":6,"h":6},
                  {"id":"f1","type":"filter","x":0,"y":6,"w":4,"h":2,
                   "config":{"fieldName":"region","datasetId":"ds1","cascadeFrom":{"widgetId":"w1"}}}
                ]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }

    @Test
    void rejectsFilterCascadeCycle() throws Exception {
        var layout = mapper.readTree("""
                {"widgets":[
                  {"id":"f1","type":"filter","x":0,"y":0,"w":4,"h":2,
                   "config":{"fieldName":"a","datasetId":"ds1","cascadeFrom":{"widgetId":"f2"}}},
                  {"id":"f2","type":"filter","x":4,"y":0,"w":4,"h":2,
                   "config":{"fieldName":"b","datasetId":"ds1","cascadeFrom":{"widgetId":"f1"}}}
                ]}
                """);
        assertThrows(BizException.class, () -> LayoutConfigValidator.validate(layout));
    }
}
