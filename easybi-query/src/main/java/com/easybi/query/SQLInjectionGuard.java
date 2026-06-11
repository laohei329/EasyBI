package com.easybi.query;

import com.easybi.common.exception.BizException;

/**
 * 生成 SQL 安全校验（Phase 1 关键字黑名单）。
 * <p>合法业务 UNION 不在此拦截；注入特征由 QueryEngine AST 与白名单进一步约束。
 */
public final class SQLInjectionGuard {

    private SQLInjectionGuard() {
    }

    public static void validate(String sql) {
        if (sql == null || sql.isBlank()) {
            return;
        }
        String upper = sql.toUpperCase();
        String[] forbidden = {
                ";--", "/*", "*/", "XP_", "EXEC ", "EXECUTE "
        };
        for (String f : forbidden) {
            if (upper.contains(f)) {
                throw new BizException(400, "Unsafe SQL pattern detected");
            }
        }
    }
}