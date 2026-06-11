package com.easybi.query;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;

/**
 * 统一 base SQL 解析：SemanticResolver + 可选 BaseSqlEnricher。
 */
public class BaseSqlResolver {

    private final SemanticResolver semanticResolver;
    private final BaseSqlEnricher enricher;

    public BaseSqlResolver(SemanticResolver semanticResolver, BaseSqlEnricher enricher) {
        this.semanticResolver = semanticResolver;
        this.enricher = enricher != null ? enricher : (id, sql, snapshot) -> sql;
    }

    public String resolve(String datasetId,
                          String datasetType,
                          JsonNode queryConfig,
                          List<JoinRelation> joinRelations,
                          String schemaSnapshot) {
        String baseSql = semanticResolver.resolveBaseSQL(datasetType, queryConfig, joinRelations);
        // 计算字段注入不依赖 schema_snapshot（物理列名来自 bi_dataset_field）
        return enricher.enrich(datasetId, baseSql, schemaSnapshot);
    }
}
