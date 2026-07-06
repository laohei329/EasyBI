package com.easybi.query;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.easybi.query.cache.CacheKeyGenerator;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * 将用户 {@code data_scope} 转为 SQL WHERE 片段（字段须在白名单内）。
 */
public final class RowLevelSqlBuilder {

    private RowLevelSqlBuilder() {
    }

    public static List<String> buildConditions(JsonNode dataScope, Set<String> allowedFields) {
        if (dataScope == null || dataScope.isNull() || !dataScope.has("rules")) {
            return List.of();
        }
        String logic = dataScope.path("logic").asText("and").toLowerCase();
        if (!"and".equals(logic) && !"or".equals(logic)) {
            throw new BizException(403, "Unsupported row-level logic: " + logic);
        }
        JsonNode rules = dataScope.get("rules");
        if (!rules.isArray() || rules.isEmpty()) {
            return List.of();
        }
        List<String> parts = new ArrayList<>();
        for (JsonNode rule : rules) {
            String field = ChartConfigSanitizer.validatePlainFieldName(
                    rule.path("field").asText(""), allowedFields);
            String quoted = "`" + field.replace("`", "``") + "`";
            String op = rule.path("op").asText("eq");
            JsonNode values = rule.get("values");
            if (values == null || !values.isArray() || values.isEmpty()) {
                throw new BizException(403, "Row-level rule missing values for field: " + field);
            }
            if ("in".equalsIgnoreCase(op)) {
                StringBuilder in = new StringBuilder(quoted).append(" IN (");
                for (int i = 0; i < values.size(); i++) {
                    if (i > 0) {
                        in.append(", ");
                    }
                    in.append(ChartConfigSanitizer.quoteFilterValue(values.get(i).asText()));
                }
                in.append(")");
                parts.add(in.toString());
            } else if ("eq".equalsIgnoreCase(op)) {
                parts.add(quoted + " = " + ChartConfigSanitizer.quoteFilterValue(values.get(0).asText()));
            } else {
                throw new BizException(403, "Unsupported row-level op: " + op);
            }
        }
        if (parts.isEmpty()) {
            return List.of();
        }
        if ("or".equals(logic)) {
            return List.of("(" + String.join(" OR ", parts) + ")");
        }
        return List.copyOf(parts);
    }

    public static String hashScope(JsonNode dataScope) {
        return hashScope(dataScope, null);
    }

    public static String hashScope(JsonNode dataScope, ObjectMapper mapper) {
        if (dataScope == null || dataScope.isNull()) {
            return "__none__";
        }
        if (mapper == null) {
            return dataScope.toString();
        }
        try {
            ObjectMapper canonical = mapper.copy().configure(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS, true);
            JsonNode normalized = sortJsonNode(dataScope.deepCopy(), canonical);
            return CacheKeyGenerator.hashPayload(canonical.writeValueAsString(normalized));
        } catch (JsonProcessingException e) {
            return "__invalid__";
        }
    }

    private static JsonNode sortJsonNode(JsonNode node, ObjectMapper mapper) {
        if (node == null || node.isNull()) {
            return node;
        }
        if (node.isObject()) {
            ObjectNode sorted = mapper.createObjectNode();
            java.util.TreeMap<String, JsonNode> fields = new java.util.TreeMap<>();
            node.fields().forEachRemaining(e -> fields.put(e.getKey(), sortJsonNode(e.getValue(), mapper)));
            fields.forEach(sorted::set);
            return sorted;
        }
        if (node.isArray()) {
            ArrayNode arr = mapper.createArrayNode();
            node.forEach(child -> arr.add(sortJsonNode(child, mapper)));
            return arr;
        }
        return node;
    }
}
