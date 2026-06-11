package com.easybi.server.validation.security;

import com.easybi.common.exception.BizException;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/** publish_token 格式与最小熵校验（公开 API 入口）。 */
public final class PublishTokenValidator {

    /** 与 DashboardPublishService UUID 无连字符格式一致（32 hex）。 */
    public static final int MIN_TOKEN_LENGTH = 32;
    private static final Pattern TOKEN_PATTERN = Pattern.compile("^[a-zA-Z0-9]{32,64}$");

    private static final Set<String> BLOCKED_TOKENS = Set.of(
            "demo-sales-publish",
            "demo",
            "test",
            "publish",
            "public");

    private PublishTokenValidator() {
    }

    public static void validate(String publishToken) {
        if (publishToken == null || publishToken.isBlank()) {
            throw new BizException(404, "Published dashboard not found");
        }
        String token = publishToken.trim();
        if (token.length() < MIN_TOKEN_LENGTH || !TOKEN_PATTERN.matcher(token).matches()) {
            throw new BizException(404, "Published dashboard not found");
        }
        String lower = token.toLowerCase(Locale.ROOT);
        if (BLOCKED_TOKENS.contains(lower) || lower.startsWith("demo-")) {
            throw new BizException(404, "Published dashboard not found");
        }
    }
}
