package com.easybi.query;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;
import java.util.Set;

/**
 * 行级权限：将用户 data_scope 转为可并入 ChartSQLBuilder 的 WHERE 条件。
 */
public class PermissionGuard {

    /**
     * @param skipRowLevel admin 等角色跳过行级过滤
     */
    public List<String> resolveRowLevelConditions(JsonNode dataScope, Set<String> allowedFields, boolean skipRowLevel) {
        if (skipRowLevel) {
            return List.of();
        }
        return RowLevelSqlBuilder.buildConditions(dataScope, allowedFields);
    }
}
