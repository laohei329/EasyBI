package com.easybi.server.validation.layout;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PublicLayoutSanitizerTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void redactForPublic_removesFilterDatasetId() throws Exception {
        var layout = mapper.readTree("""
                {
                  "widgets": [
                    {
                      "id": "f1",
                      "type": "filter",
                      "config": { "fieldName": "region", "datasetId": "ds-secret" }
                    }
                  ]
                }
                """);
        var redacted = PublicLayoutSanitizer.redactForPublic(layout);
        assertFalse(redacted.path("widgets").get(0).path("config").has("datasetId"));
        assertTrue(redacted.path("widgets").get(0).path("config").has("fieldName"));
    }

    @Test
    void redactForPublic_removesNestedTabFilterDatasetId() throws Exception {
        var layout = mapper.readTree("""
                {
                  "widgets": [
                    {
                      "id": "t1",
                      "type": "tab",
                      "config": {
                        "tabs": [
                          {
                            "key": "a",
                            "widgets": [
                              {
                                "id": "f2",
                                "type": "filter",
                                "config": { "datasetId": "ds-nested" }
                              }
                            ]
                          }
                        ]
                      }
                    }
                  ]
                }
                """);
        var redacted = PublicLayoutSanitizer.redactForPublic(layout);
        var filter = redacted.path("widgets").get(0)
                .path("config").path("tabs").get(0)
                .path("widgets").get(0);
        assertFalse(filter.path("config").has("datasetId"));
    }

    @Test
    void redactForPublic_removesMobileFilterDatasetId() throws Exception {
        var layout = mapper.readTree("""
                {
                  "widgets": [],
                  "mobile": {
                    "widgets": [
                      {
                        "id": "mf1",
                        "type": "filter",
                        "config": { "fieldName": "region", "datasetId": "ds-mobile" }
                      }
                    ]
                  }
                }
                """);
        var redacted = PublicLayoutSanitizer.redactForPublic(layout);
        var filter = redacted.path("mobile").path("widgets").get(0);
        assertFalse(filter.path("config").has("datasetId"));
        assertTrue(filter.path("config").has("fieldName"));
    }
}
