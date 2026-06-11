package com.easybi.server.service;

import com.easybi.server.dto.RuntimeFilterDto;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Component
public class ChartConfigFilterMerger {

    private final ObjectMapper objectMapper;

    public ChartConfigFilterMerger(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public JsonNode merge(JsonNode config, List<RuntimeFilterDto> runtimeFilters) {
        if (runtimeFilters == null || runtimeFilters.isEmpty()) {
            return config;
        }
        ObjectNode merged = config.deepCopy();
        ArrayNode filters = merged.has("filters") && merged.get("filters").isArray()
                ? (ArrayNode) merged.get("filters")
                : objectMapper.createArrayNode();
        for (RuntimeFilterDto rf : runtimeFilters) {
            if ("in".equals(rf.op())) {
                if (rf.values() == null || rf.values().isEmpty()) {
                    continue;
                }
            } else if (rf.value() == null || rf.value().isBlank()) {
                continue;
            }
            ObjectNode node = objectMapper.createObjectNode();
            node.put("field_name", rf.fieldName());
            String op = rf.op() != null ? rf.op() : "eq";
            node.put("op", op);
            if ("in".equals(op) && rf.values() != null && !rf.values().isEmpty()) {
                var arr = objectMapper.createArrayNode();
                rf.values().forEach(arr::add);
                node.set("values", arr);
            } else {
                node.put("value", rf.value());
                if ("between".equals(op) && rf.valueTo() != null && !rf.valueTo().isBlank()) {
                    node.put("value_to", rf.valueTo());
                }
            }
            filters.add(node);
        }
        merged.set("filters", filters);
        return merged;
    }

    public List<RuntimeFilterDto> filtersForChart(
            String chartId,
            List<RuntimeFilterDto> globalFilters,
            Map<String, List<RuntimeFilterDto>> chartFilters) {
        List<RuntimeFilterDto> out = new ArrayList<>();
        if (globalFilters != null) {
            out.addAll(globalFilters);
        }
        if (chartFilters != null && chartFilters.containsKey(chartId)) {
            out.addAll(chartFilters.get(chartId));
        }
        return out;
    }
}
