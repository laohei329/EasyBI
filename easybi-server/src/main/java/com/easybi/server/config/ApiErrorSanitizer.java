package com.easybi.server.config;

/**
 * 对外 API 错误文案脱敏，避免泄露 JDBC/SQL 细节。
 */
public final class ApiErrorSanitizer {

    private ApiErrorSanitizer() {
    }

    public static String sanitize(String raw) {
        if (raw == null || raw.isBlank()) {
            return "Operation failed";
        }
        String lower = raw.toLowerCase();
        if (lower.contains("access denied") || lower.contains("communications link")
                || lower.contains("connection refused") || lower.contains("unknown database")) {
            return "Database connection failed";
        }
        if (lower.contains("syntax error") || lower.contains("sql")) {
            return "Query execution failed";
        }
        return raw.length() > 200 ? raw.substring(0, 200) + "…" : raw;
    }
}
