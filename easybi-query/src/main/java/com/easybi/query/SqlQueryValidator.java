package com.easybi.query;

import com.easybi.common.exception.BizException;
import net.sf.jsqlparser.parser.CCJSqlParserUtil;
import net.sf.jsqlparser.statement.Statement;
import net.sf.jsqlparser.statement.Statements;
import net.sf.jsqlparser.statement.select.Select;

/**
 * sql_query 类型仅允许单条 SELECT 语句（JSqlParser AST + 关键字兜底）。
 */
public final class SqlQueryValidator {

    private SqlQueryValidator() {
    }

    public static void validateSelectOnly(String sql) {
        validateAstSelectOnly(sql);
        validateForbiddenKeywords(sql.strip().toUpperCase());
    }

    private static void validateAstSelectOnly(String sql) {
        try {
            Statements statements = CCJSqlParserUtil.parseStatements(sql);
            if (statements == null || statements.isEmpty()) {
                throw new BizException(400, "Only SELECT statements are allowed");
            }
            if (statements.size() > 1) {
                throw new BizException(400, "Multiple statements are not allowed");
            }
            Statement statement = statements.get(0);
            if (!(statement instanceof Select)) {
                throw new BizException(400, "Only SELECT statements are allowed");
            }
        } catch (BizException e) {
            throw e;
        } catch (Exception e) {
            throw new BizException(400, "Invalid or non-SELECT SQL");
        }
    }

    private static void validateForbiddenKeywords(String normalized) {
        if (!normalized.startsWith("SELECT")) {
            throw new BizException(400, "Only SELECT statements are allowed");
        }
        String[] forbidden = {
                "INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "CREATE", "TRUNCATE", "GRANT", "REVOKE",
                "INTO", "MERGE", "CALL", "EXECUTE", "EXEC", "LOAD", "COPY", "REPLACE", "UPSERT",
                "HANDLER", "PREPARE", "OUTFILE", "DUMPFILE"
        };
        for (String kw : forbidden) {
            if (containsKeyword(normalized, kw)) {
                throw new BizException(400, "Forbidden keyword in SQL: " + kw);
            }
        }
        if (normalized.contains(";") && normalized.indexOf(';') < normalized.length() - 1) {
            throw new BizException(400, "Multiple statements are not allowed");
        }
    }

    /** 独立 SQL 关键字（非标识符片段，如 LAST_UPDATE_TIME 中的 UPDATE 不算）。 */
    private static boolean containsKeyword(String normalized, String keyword) {
        int idx = normalized.indexOf(keyword);
        while (idx >= 0) {
            boolean leftOk = idx == 0 || !isSqlIdentifierPart(normalized.charAt(idx - 1));
            int end = idx + keyword.length();
            boolean rightOk = end >= normalized.length() || !isSqlIdentifierPart(normalized.charAt(end));
            if (leftOk && rightOk) {
                return true;
            }
            idx = normalized.indexOf(keyword, idx + 1);
        }
        return false;
    }

    private static boolean isSqlIdentifierPart(char c) {
        return Character.isLetterOrDigit(c) || c == '_';
    }
}
