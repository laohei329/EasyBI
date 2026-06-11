package com.easybi.server.validation.security;

import com.easybi.common.exception.BizException;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** 从 JDBC URL 解析 host 并做 SSRF 校验。 */
public final class JdbcUrlHostValidator {

    private static final Pattern HOST_IN_JDBC =
            Pattern.compile("jdbc:[^:]+://([^:/?#]+)", Pattern.CASE_INSENSITIVE);

    private JdbcUrlHostValidator() {
    }

    public static void validateJdbcUrl(String jdbcUrl, String fieldLabel, boolean allowLocalhost) {
        if (jdbcUrl == null || jdbcUrl.isBlank()) {
            throw new BizException(400, fieldLabel + " is required");
        }
        Matcher m = HOST_IN_JDBC.matcher(jdbcUrl.trim());
        if (!m.find()) {
            throw new BizException(400, fieldLabel + " must be a valid JDBC URL (jdbc:vendor://host/...)");
        }
        DataSourceHostValidator.validateHost(m.group(1), fieldLabel, allowLocalhost);
    }
}
