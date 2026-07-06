package com.easybi.query;

/**
 * 执行前 SQL 安全网关：快速模式校验 + JSqlParser 单 SELECT AST。
 */
public final class SqlExecutionGuard {

    private SqlExecutionGuard() {
    }

    public static void validateForExecution(String sql) {
        SQLInjectionGuard.validate(sql);
        SqlQueryValidator.validateSelectOnly(sql);
    }
}
