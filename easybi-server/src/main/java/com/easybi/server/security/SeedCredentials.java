package com.easybi.server.security;

import java.util.Set;

import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * dev 演示账号 bcrypt 哈希（{@link DevSeedUserBootstrap} 写入）；生产禁止用 admin123/viewer123 登录，dev 首次登录须改密。
 */
public final class SeedCredentials {

    /** admin123 */
    public static final String ADMIN_HASH =
            "$2a$10$W2wGRytMgrZMkoBMkMgOGeTkfT.tbMZwEM9zluLvEz3qksi1yowiq";
    /** viewer123 */
    public static final String VIEWER_HASH =
            "$2a$10$m1XWKk2abVkxSJZVDO5Gj.oyHa1e/c1weiPzQTDygHp9i/DCFXml2";

    private static final Set<String> KNOWN = Set.of(ADMIN_HASH, VIEWER_HASH);

    private SeedCredentials() {
    }

    public static boolean isSeedPassword(String passwordHash) {
        return passwordHash != null && KNOWN.contains(passwordHash);
    }

    public static boolean matchesKnownSeedPlainPassword(String plainPassword, PasswordEncoder encoder) {
        if (plainPassword == null || plainPassword.isBlank()) {
            return false;
        }
        return encoder.matches(plainPassword, ADMIN_HASH) || encoder.matches(plainPassword, VIEWER_HASH);
    }
}
