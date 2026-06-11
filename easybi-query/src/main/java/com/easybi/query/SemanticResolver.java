package com.easybi.query;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;

/**
 * 解析数据集 query_config 为基础 FROM 子句（architecture §6.8）。
 */
public class SemanticResolver {

    public String resolveBaseSQL(String datasetType, JsonNode queryConfig) {
        return resolveBaseSQL(datasetType, queryConfig, List.of());
    }

    public String resolveBaseSQL(String datasetType, JsonNode queryConfig, List<JoinRelation> relations) {
        return switch (datasetType) {
            case "sql_query" -> {
                if (!queryConfig.has("sql")) {
                    throw new BizException(400, "sql_query requires sql field");
                }
                String sql = queryConfig.get("sql").asText().trim();
                SqlQueryValidator.validateSelectOnly(sql);
                yield sql;
            }
            case "table" -> {
                String schema = queryConfig.path("schema").asText("").trim();
                String table = queryConfig.get("table").asText().trim();
                if (table.isBlank()) {
                    throw new BizException(400, "table type requires table name");
                }
                if (!schema.isBlank()) {
                    ChartConfigSanitizer.validateSqlIdentifier(schema, "schema");
                }
                ChartConfigSanitizer.validateSqlIdentifier(table, "table");
                yield "SELECT * FROM " + quoteTable(schema, table);
            }
            case "join_model" -> JoinModelSqlBuilder.build(queryConfig, relations);
            case "union" -> buildUnionSQL(queryConfig);
            default -> throw new BizException(400, "Unsupported dataset type: " + datasetType);
        };
    }

    private String buildUnionSQL(JsonNode queryConfig) {
        JsonNode queries = queryConfig.path("queries");
        if (!queries.isArray() || queries.size() < 2) {
            throw new BizException(400, "union requires at least 2 queries");
        }
        String unionType = queryConfig.path("unionType").asText("UNION ALL");
        if (!"UNION".equalsIgnoreCase(unionType) && !"UNION ALL".equalsIgnoreCase(unionType)) {
            throw new BizException(400, "unionType must be UNION or UNION ALL");
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < queries.size(); i++) {
            if (i > 0) {
                sb.append(" ").append(unionType.toUpperCase()).append(" ");
            }
            String sql = queries.get(i).path("sql").asText("").trim();
            if (sql.isBlank()) {
                throw new BizException(400, "union query sql is required");
            }
            SqlQueryValidator.validateSelectOnly(sql);
            sb.append("(").append(sql).append(")");
        }
        return sb.toString();
    }

    private String quoteTable(String schema, String table) {
        if (schema != null && !schema.isBlank()) {
            return quoteIdentifier(schema) + "." + quoteIdentifier(table);
        }
        return quoteIdentifier(table);
    }

    private String quoteIdentifier(String name) {
        return "`" + name.replace("`", "``") + "`";
    }
}
