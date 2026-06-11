package com.easybi.query;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * 根据 baseTable + relations 生成 JOIN SQL。
 */
public final class JoinModelSqlBuilder {

    private JoinModelSqlBuilder() {
    }

    public static String build(JsonNode queryConfig, List<JoinRelation> relations) {
        String schema = queryConfig.path("schema").asText("");
        String baseTable = queryConfig.path("baseTable").asText("");
        if (baseTable.isBlank()) {
            throw new BizException(400, "join_model requires baseTable");
        }
        String baseAlias = queryConfig.path("baseAlias").asText("t0");
        ChartConfigSanitizer.validateSqlIdentifier(baseAlias, "baseAlias");
        String from = quoteTable(schema, baseTable) + " " + baseAlias;

        Set<String> aliases = new LinkedHashSet<>();
        aliases.add(baseAlias);

        String leftAlias = baseAlias;
        int idx = 1;
        for (JoinRelation rel : relations) {
            String joinKw = normalizeJoinType(rel.joinType());
            String rightAlias = "t" + idx++;
            aliases.add(rightAlias);
            from += " " + joinKw + " " + quoteTable(schema, rel.rightTable()) + " " + rightAlias
                    + " ON " + buildOnClause(rel.joinCondition(), leftAlias, rightAlias);
            leftAlias = rightAlias;
        }

        JsonNode selectFields = queryConfig.path("selectFields");
        if (selectFields.isArray() && !selectFields.isEmpty()) {
            StringBuilder sel = new StringBuilder("SELECT ");
            for (int i = 0; i < selectFields.size(); i++) {
                if (i > 0) {
                    sel.append(", ");
                }
                sel.append(safeSelectExpression(selectFields.get(i).asText(), aliases));
            }
            return sel.append(" FROM ").append(from).toString();
        }
        return "SELECT * FROM " + from;
    }

    /** selectFields 仅允许 alias.field，alias 须在 join 别名集合内。 */
    static String safeSelectExpression(String raw, Set<String> aliases) {
        if (raw == null || raw.isBlank()) {
            throw new BizException(400, "selectFields entry must not be blank");
        }
        String trimmed = raw.trim();
        int dot = trimmed.indexOf('.');
        if (dot <= 0 || dot >= trimmed.length() - 1) {
            throw new BizException(400, "selectFields entry must be alias.field");
        }
        String alias = trimmed.substring(0, dot).trim();
        String field = trimmed.substring(dot + 1).trim();
        ChartConfigSanitizer.validateSqlIdentifier(alias, "selectFields alias");
        ChartConfigSanitizer.validateSqlIdentifier(field, "selectFields field");
        if (!aliases.contains(alias)) {
            throw new BizException(400, "Unknown alias in selectFields: " + alias);
        }
        return alias + "." + quoteIdentifier(field);
    }

    private static String buildOnClause(JsonNode condition, String leftAlias, String rightAlias) {
        if (condition == null || !condition.isArray() || condition.isEmpty()) {
            throw new BizException(400, "join_condition required");
        }
        StringBuilder on = new StringBuilder();
        for (int i = 0; i < condition.size(); i++) {
            if (i > 0) {
                on.append(" AND ");
            }
            JsonNode c = condition.get(i);
            String leftField = c.path("left_field").asText();
            String rightField = c.path("right_field").asText();
            String op = c.path("op").asText("eq");
            if (!"eq".equalsIgnoreCase(op)) {
                throw new BizException(400, "Only eq join supported in join_condition");
            }
            on.append(leftAlias).append(".").append(quoteIdentifier(leftField))
                    .append(" = ")
                    .append(rightAlias).append(".").append(quoteIdentifier(rightField));
        }
        return on.toString();
    }

    private static String normalizeJoinType(String joinType) {
        return switch (joinType.toLowerCase(Locale.ROOT)) {
            case "inner" -> "INNER JOIN";
            case "left" -> "LEFT JOIN";
            case "right" -> "RIGHT JOIN";
            default -> throw new BizException(400, "Unsupported join type: " + joinType);
        };
    }

    private static String quoteTable(String schema, String table) {
        ChartConfigSanitizer.validateSqlIdentifier(table, "table");
        if (schema != null && !schema.isBlank()) {
            ChartConfigSanitizer.validateSqlIdentifier(schema, "schema");
            return quoteIdentifier(schema) + "." + quoteIdentifier(table);
        }
        return quoteIdentifier(table);
    }

    private static String quoteIdentifier(String name) {
        ChartConfigSanitizer.validateSqlIdentifier(name, "identifier");
        return "`" + name.replace("`", "``") + "`";
    }
}
