package com.easybi.query;

/**
 * 在语义层 base SQL 之上注入计算字段等扩展（由 server 层实现）。
 */
@FunctionalInterface
public interface BaseSqlEnricher {

    String enrich(String datasetId, String baseSql, String schemaSnapshot);
}
