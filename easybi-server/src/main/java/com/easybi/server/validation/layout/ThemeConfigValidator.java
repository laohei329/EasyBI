package com.easybi.server.validation.layout;

import com.easybi.common.exception.BizException;
import com.easybi.server.validation.security.UrlSecurityValidator;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.Set;

/** 仪表盘 theme_config 白名单字段校验。 */
public final class ThemeConfigValidator {

    private static final Set<String> ALLOWED_KEYS = Set.of(
            "primaryColor", "canvasBackground", "cardBackground");

    private ThemeConfigValidator() {
    }

    public static void validate(JsonNode themeConfig) {
        if (themeConfig == null || themeConfig.isNull()) {
            return;
        }
        if (!themeConfig.isObject()) {
            throw new BizException(400, "themeConfig must be a JSON object");
        }
        themeConfig.fieldNames().forEachRemaining(key -> {
            if (!ALLOWED_KEYS.contains(key)) {
                throw new BizException(400, "Unknown themeConfig field: " + key);
            }
        });
        UrlSecurityValidator.validateOptionalHexColor(
                themeConfig.path("primaryColor").asText(null), "themeConfig.primaryColor");
        UrlSecurityValidator.validateOptionalHexColor(
                themeConfig.path("canvasBackground").asText(null), "themeConfig.canvasBackground");
        UrlSecurityValidator.validateOptionalHexColor(
                themeConfig.path("cardBackground").asText(null), "themeConfig.cardBackground");
    }
}
