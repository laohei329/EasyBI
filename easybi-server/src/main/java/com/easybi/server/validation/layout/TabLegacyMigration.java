package com.easybi.server.validation.layout;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** 将 Tab 页签 legacy widgetIds（引用根画布）迁移为 tab.widgets[] 嵌套模型。 */
public final class TabLegacyMigration {

    private TabLegacyMigration() {
    }

    public static ArrayNode migrateRootWidgets(ArrayNode widgets) {
        if (widgets == null || !widgets.isArray()) {
            return JsonNodeFactory.instance.arrayNode();
        }
        List<ObjectNode> pool = new ArrayList<>();
        for (JsonNode node : widgets) {
            if (node instanceof ObjectNode obj) {
                pool.add(obj.deepCopy());
            }
        }
        Set<String> consumed = new HashSet<>();
        for (ObjectNode widget : pool) {
            processTabWidget(widget, pool, consumed);
        }
        ArrayNode out = JsonNodeFactory.instance.arrayNode();
        for (ObjectNode widget : pool) {
            String id = widget.path("id").asText("");
            if (!consumed.contains(id)) {
                out.add(widget);
            }
        }
        return out;
    }

    private static void processTabWidget(ObjectNode widget, List<ObjectNode> pool, Set<String> consumed) {
        if (!"tab".equals(widget.path("type").asText())) {
            return;
        }
        JsonNode configNode = widget.get("config");
        if (!(configNode instanceof ObjectNode config)) {
            return;
        }
        JsonNode tabsNode = config.get("tabs");
        if (!(tabsNode instanceof ArrayNode tabs)) {
            return;
        }
        for (JsonNode tabNode : tabs) {
            if (!(tabNode instanceof ObjectNode tab)) {
                continue;
            }
            ArrayNode paneWidgets = JsonNodeFactory.instance.arrayNode();
            JsonNode existing = tab.path("widgets");
            if (existing.isArray()) {
                for (JsonNode child : existing) {
                    paneWidgets.add(child.deepCopy());
                }
            }
            JsonNode widgetIds = tab.get("widgetIds");
            if (widgetIds != null && widgetIds.isArray()) {
                for (JsonNode ref : widgetIds) {
                    String id = ref.asText("").trim();
                    if (id.isBlank() || consumed.contains(id)) {
                        continue;
                    }
                    ObjectNode found = findInPool(pool, id);
                    if (found != null) {
                        paneWidgets.add(found.deepCopy());
                        consumed.add(id);
                    }
                }
            }
            tab.remove("widgetIds");
            ArrayNode nestedOut = JsonNodeFactory.instance.arrayNode();
            for (JsonNode child : paneWidgets) {
                if (child instanceof ObjectNode childObj) {
                    processTabWidget(childObj, pool, consumed);
                    nestedOut.add(childObj);
                } else {
                    nestedOut.add(child);
                }
            }
            tab.set("widgets", nestedOut);
        }
    }

    private static ObjectNode findInPool(List<ObjectNode> pool, String id) {
        for (ObjectNode widget : pool) {
            if (id.equals(widget.path("id").asText())) {
                return widget;
            }
        }
        return null;
    }
}
