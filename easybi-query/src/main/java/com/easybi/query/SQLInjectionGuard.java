package com.easybi.query;

import com.easybi.common.exception.BizException;

import java.util.Locale;

/**
 * 生成 SQL 快速模式校验（黑名单 + 堆叠语句探测）。
 * <p>执行前须与 {@link SqlQueryValidator} 组合使用，见 {@link SqlExecutionGuard}。
 */
public final class SQLInjectionGuard {

    private SQLInjectionGuard() {
    }

    public static void validate(String sql) {
        if (sql == null || sql.isBlank()) {
            return;
        }
        if (sql.indexOf('\0') >= 0) {
            throw new BizException(400, "Unsafe SQL pattern detected");
        }
        String upperRaw = sql.toUpperCase(Locale.ROOT);
        if (upperRaw.contains(";--")) {
            throw new BizException(400, "Unsafe SQL pattern detected");
        }
        String stripped = stripComments(sql);
        rejectStackedStatements(stripped);
        String upper = stripped.toUpperCase(Locale.ROOT);
        String[] forbidden = {
                "XP_", "EXEC ", "EXECUTE "
        };
        for (String f : forbidden) {
            if (upper.contains(f)) {
                throw new BizException(400, "Unsafe SQL pattern detected");
            }
        }
    }

    /**
     * 剥离块注释与行注释后再做模式检测，避免合法 sql_query 中的块注释被误杀。
     * 堆叠语句探测亦在剥离后的 SQL 上执行，字符串字面量仍保留。
     */
    static String stripComments(String sql) {
        StringBuilder out = new StringBuilder(sql.length());
        boolean inSingleQuote = false;
        boolean inBlockComment = false;
        boolean inLineComment = false;
        for (int i = 0; i < sql.length(); i++) {
            char c = sql.charAt(i);
            if (inLineComment) {
                if (c == '\n' || c == '\r') {
                    inLineComment = false;
                    out.append(c);
                }
                continue;
            }
            if (inBlockComment) {
                if (c == '*' && i + 1 < sql.length() && sql.charAt(i + 1) == '/') {
                    inBlockComment = false;
                    i++;
                }
                continue;
            }
            if (inSingleQuote) {
                out.append(c);
                if (c == '\'') {
                    if (i + 1 < sql.length() && sql.charAt(i + 1) == '\'') {
                        out.append(sql.charAt(++i));
                    } else {
                        inSingleQuote = false;
                    }
                }
                continue;
            }
            if (c == '\'') {
                inSingleQuote = true;
                out.append(c);
            } else if (c == '-' && i + 1 < sql.length() && sql.charAt(i + 1) == '-') {
                inLineComment = true;
                i++;
            } else if (c == '/' && i + 1 < sql.length() && sql.charAt(i + 1) == '*') {
                inBlockComment = true;
                i++;
            } else {
                out.append(c);
            }
        }
        return out.toString();
    }

    /** 拒绝分号后的第二条语句（字符串字面量外的简化探测）。 */
    static void rejectStackedStatements(String sql) {
        boolean inSingleQuote = false;
        for (int i = 0; i < sql.length(); i++) {
            char c = sql.charAt(i);
            if (c == '\'') {
                if (inSingleQuote && i + 1 < sql.length() && sql.charAt(i + 1) == '\'') {
                    i++;
                    continue;
                }
                inSingleQuote = !inSingleQuote;
                continue;
            }
            if (!inSingleQuote && c == ';') {
                String tail = sql.substring(i + 1).strip();
                if (!tail.isEmpty()) {
                    throw new BizException(400, "Unsafe SQL pattern detected");
                }
            }
        }
    }
}
