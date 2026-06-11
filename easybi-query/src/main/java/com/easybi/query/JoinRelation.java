package com.easybi.query;

import com.fasterxml.jackson.databind.JsonNode;

/**
 * join_model 关联定义（与 bi_dataset_relation 对应）。
 */
public record JoinRelation(
        String leftTable,
        String rightTable,
        String joinType,
        JsonNode joinCondition
) {
}
