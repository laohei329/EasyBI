package com.easybi.query;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import com.easybi.common.exception.BizException;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SemanticResolverPhase3Test {

    private final SemanticResolver resolver = new SemanticResolver();
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void tableRejectsInvalidIdentifier() throws Exception {
        String cfg = "{\"schema\":\"easybi\",\"table\":\"demo;drop\"}";
        assertThrows(BizException.class, () -> resolver.resolveBaseSQL("table", mapper.readTree(cfg)));
    }

    @Test
    void tableAllowsValidSchemaAndTable() throws Exception {
        String cfg = "{\"schema\":\"easybi\",\"table\":\"demo_orders\"}";
        String sql = resolver.resolveBaseSQL("table", mapper.readTree(cfg));
        assertTrue(sql.contains("`easybi`.`demo_orders`"));
    }

    @Test
    void unionCombinesQueries() throws Exception {
        String cfg = """
                {"unionType":"UNION ALL","queries":[
                  {"sql":"SELECT region FROM t WHERE region='华东'"},
                  {"sql":"SELECT region FROM t WHERE region='华南'"}
                ]}
                """;
        String sql = resolver.resolveBaseSQL("union", mapper.readTree(cfg));
        assertTrue(sql.contains("UNION ALL"));
        assertTrue(sql.contains("华东"));
    }

    @Test
    void joinModelBuildsFromAndJoin() throws Exception {
        String cfg = """
                {"schema":"easybi","baseTable":"demo_orders","baseAlias":"o",
                 "selectFields":["o.region","o.amount"]}
                """;
        var rel = new JoinRelation(
                "demo_orders",
                "demo_region_dim",
                "inner",
                mapper.readTree("[{\"left_field\":\"region\",\"right_field\":\"region_name\",\"op\":\"eq\"}]"));
        String sql = resolver.resolveBaseSQL("join_model", mapper.readTree(cfg), List.of(rel));
        assertTrue(sql.contains("INNER JOIN"));
        assertTrue(sql.contains("demo_orders"));
    }
}
