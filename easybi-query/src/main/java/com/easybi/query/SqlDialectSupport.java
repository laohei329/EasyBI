package com.easybi.query;

import com.easybi.common.enums.DataSourceType;

import java.util.regex.Pattern;

/**
 * 图表 SQL 方言：标识符引号与行数限制（MySQL / PostgreSQL / Oracle / SQL Server）。
 */
public final class SqlDialectSupport {

    private static final Pattern BACKTICK_IDENTIFIER = Pattern.compile("`([^`]+)`");

    private SqlDialectSupport() {
    }

    public static String resolveIdentifiers(String sql, DataSourceType type) {
        if (type == DataSourceType.MYSQL || type == null) {
            return sql;
        }
        return BACKTICK_IDENTIFIER.matcher(sql).replaceAll(match -> switch (type) {
            case POSTGRESQL, ORACLE -> "\"" + match.group(1) + "\"";
            case SQLSERVER -> "[" + match.group(1) + "]";
            default -> match.group(0);
        });
    }

    public static String appendRowLimit(String sql, DataSourceType type, int limit) {
        return switch (type) {
            case POSTGRESQL, ORACLE -> sql + " FETCH FIRST " + limit + " ROWS ONLY";
            case SQLSERVER -> {
                if (sql.regionMatches(true, 0, "SELECT ", 0, 7)) {
                    yield "SELECT TOP " + limit + sql.substring(6);
                }
                yield sql + " OFFSET 0 ROWS FETCH NEXT " + limit + " ROWS ONLY";
            }
            default -> sql + " LIMIT " + limit;
        };
    }

    /** 是否已含方言相关的行数限制子句。 */
    public static boolean hasRowLimit(String sql) {
        if (sql == null || sql.isBlank()) {
            return false;
        }
        String upper = sql.toUpperCase(java.util.Locale.ROOT);
        if (upper.contains(" LIMIT ")) {
            return true;
        }
        if (upper.contains(" FETCH FIRST ") || upper.contains(" FETCH NEXT ")) {
            return true;
        }
        return upper.matches("(?s).*\\bSELECT\\s+TOP\\s+\\d+\\b.*");
    }

    /**
     * 将 SQL 行数限制收紧至不超过 {@code maxRows}；若无限制则追加。
     */
    public static String enforceMaxRowLimit(String sql, DataSourceType type, int maxRows) {
        if (sql == null || sql.isBlank() || maxRows <= 0) {
            return sql;
        }
        Integer existing = extractRowLimit(sql);
        if (existing == null) {
            return appendRowLimit(sql, type, maxRows);
        }
        if (existing <= maxRows) {
            return sql;
        }
        return replaceRowLimit(sql, type, maxRows);
    }

    private static Integer extractRowLimit(String sql) {
        var limitMatcher = Pattern.compile("\\s+LIMIT\\s+(\\d+)\\s*$", Pattern.CASE_INSENSITIVE).matcher(sql);
        if (limitMatcher.find()) {
            return Integer.parseInt(limitMatcher.group(1));
        }
        var fetchMatcher = Pattern.compile("\\s+FETCH\\s+FIRST\\s+(\\d+)\\s+ROWS\\s+ONLY\\s*$",
                Pattern.CASE_INSENSITIVE).matcher(sql);
        if (fetchMatcher.find()) {
            return Integer.parseInt(fetchMatcher.group(1));
        }
        var fetchNextMatcher = Pattern.compile("\\s+FETCH\\s+NEXT\\s+(\\d+)\\s+ROWS\\s+ONLY\\s*$",
                Pattern.CASE_INSENSITIVE).matcher(sql);
        if (fetchNextMatcher.find()) {
            return Integer.parseInt(fetchNextMatcher.group(1));
        }
        var topMatcher = Pattern.compile("(?is)^SELECT\\s+TOP\\s+(\\d+)\\s+").matcher(sql);
        if (topMatcher.find()) {
            return Integer.parseInt(topMatcher.group(1));
        }
        return null;
    }

    private static String replaceRowLimit(String sql, DataSourceType type, int maxRows) {
        if (Pattern.compile("\\s+LIMIT\\s+\\d+\\s*$", Pattern.CASE_INSENSITIVE).matcher(sql).find()) {
            return sql.replaceFirst("(?is)\\s+LIMIT\\s+\\d+\\s*$", " LIMIT " + maxRows);
        }
        if (Pattern.compile("\\s+FETCH\\s+FIRST\\s+\\d+\\s+ROWS\\s+ONLY\\s*$", Pattern.CASE_INSENSITIVE)
                .matcher(sql).find()) {
            return sql.replaceFirst("(?is)\\s+FETCH\\s+FIRST\\s+\\d+\\s+ROWS\\s+ONLY\\s*$",
                    " FETCH FIRST " + maxRows + " ROWS ONLY");
        }
        if (Pattern.compile("\\s+FETCH\\s+NEXT\\s+\\d+\\s+ROWS\\s+ONLY\\s*$", Pattern.CASE_INSENSITIVE)
                .matcher(sql).find()) {
            return sql.replaceFirst("(?is)\\s+FETCH\\s+NEXT\\s+\\d+\\s+ROWS\\s+ONLY\\s*$",
                    " FETCH NEXT " + maxRows + " ROWS ONLY");
        }
        if (Pattern.compile("(?is)^SELECT\\s+TOP\\s+\\d+\\s+").matcher(sql).find()) {
            return sql.replaceFirst("(?is)^SELECT\\s+TOP\\s+\\d+\\s+", "SELECT TOP " + maxRows + " ");
        }
        return appendRowLimit(sql, type, maxRows);
    }
}
