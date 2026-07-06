package com.easybi.server.validation.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * publish_token 存储：DB 存 SHA-256 hex；API/URL 仍使用明文 token（32 hex）。
 * 查找时先 hash 再查库；{@link com.easybi.server.service.PublishedDashboardAccess}
 * 在 V3 迁移窗口内对 DB 明文行做 fallback lookup。
 */
public final class PublishTokenHasher {

    private static final Pattern PLAIN_TOKEN = Pattern.compile("^[a-fA-F0-9]{32}$");
    private static final Pattern STORED_HASH = Pattern.compile("^[a-fA-F0-9]{64}$");

    private PublishTokenHasher() {
    }

    public static String hash(String plainToken) {
        if (plainToken == null || plainToken.isBlank()) {
            throw new IllegalArgumentException("plainToken required");
        }
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(plainToken.trim().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to hash publish token", e);
        }
    }

    public static boolean isStoredHash(String value) {
        return value != null && STORED_HASH.matcher(value).matches();
    }

    /** V1 明文 token（32 hex）仍存于 DB 时的兼容判定。 */
    public static boolean isLegacyPlainToken(String stored) {
        return stored != null && PLAIN_TOKEN.matcher(stored).matches();
    }

    /**
     * WS 旧 topic 通知：仅当 DB 中仍为明文 token 时可还原；哈希存储后无法推导明文。
     */
    public static String toNotifyPlainToken(String stored) {
        return isLegacyPlainToken(stored) ? stored.trim() : null;
    }
}
