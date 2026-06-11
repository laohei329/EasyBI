package com.easybi.query;

import com.easybi.common.exception.BizException;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 白名单公式解析：{@code [field_name]} 引用 + 有限运算符/函数（architecture §6.6）。
 */
public final class FormulaParser {

    private static final Pattern FIELD_REF = Pattern.compile("\\[([a-zA-Z_][a-zA-Z0-9_]*)\\]");
    private static final Pattern SAFE_EXPR = Pattern.compile(
            "^[\\s_a-zA-Z0-9`.(),+\\-*/%,'?:=<>!&|IFROUNDABSCONCATDATE_FORMAT]+$");
    private static final Set<String> FORBIDDEN_KEYWORDS = Set.of(
            "select", "insert", "update", "delete", "drop", "create", "alter", "truncate",
            "union", "join", "from", "where", "having", "into", "exec", "execute",
            "grant", "revoke", "commit", "rollback", "sleep", "benchmark");

    private FormulaParser() {
    }

    /**
     * 将公式转为 SQL 表达式片段（引用子查询别名 {@code _src}）。
     */
    public static String toSql(String formula, Set<String> allowedPhysicalFields) {
        if (formula == null || formula.isBlank()) {
            throw new BizException(400, "Formula is required");
        }
        String trimmed = formula.trim();
        rejectDangerous(trimmed);

        Matcher matcher = FIELD_REF.matcher(trimmed);
        StringBuilder out = new StringBuilder();
        while (matcher.find()) {
            String field = matcher.group(1);
            if (allowedPhysicalFields == null || !allowedPhysicalFields.contains(field)) {
                throw new BizException(400, "Formula references unknown field: " + field);
            }
            matcher.appendReplacement(out, "_src.`" + field.replace("`", "``") + "`");
        }
        matcher.appendTail(out);
        String sqlExpr = out.toString().trim();
        if (!SAFE_EXPR.matcher(sqlExpr).matches()) {
            throw new BizException(400, "Formula contains disallowed characters or tokens");
        }
        return sqlExpr;
    }

    private static void rejectDangerous(String formula) {
        String lower = formula.toLowerCase(Locale.ROOT);
        if (formula.contains(";") || formula.contains("--") || formula.contains("/*")) {
            throw new BizException(400, "Formula must not contain SQL comments or semicolons");
        }
        for (String kw : FORBIDDEN_KEYWORDS) {
            if (containsWord(lower, kw)) {
                throw new BizException(400, "Formula must not contain SQL keyword: " + kw);
            }
        }
    }

    private static boolean containsWord(String text, String word) {
        int idx = text.indexOf(word);
        while (idx >= 0) {
            boolean leftOk = idx == 0 || !Character.isLetterOrDigit(text.charAt(idx - 1));
            int end = idx + word.length();
            boolean rightOk = end >= text.length() || !Character.isLetterOrDigit(text.charAt(end));
            if (leftOk && rightOk) {
                return true;
            }
            idx = text.indexOf(word, idx + 1);
        }
        return false;
    }
}
