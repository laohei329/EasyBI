package com.easybi.server.security;

import com.easybi.server.config.JwtProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

/**
 * JWT 签发与解析（jjwt）。Token payload 含 {@code uid}、{@code tenantId}、{@code type}（access/refresh）、{@code jti}；
 * 角色/权限以 DB 实时加载，不写入 JWT。
 */
@Component
public class JwtTokenProvider {

    private final JwtProperties properties;
    private final SecretKey secretKey;

    public JwtTokenProvider(JwtProperties properties) {
        this.properties = properties;
        byte[] keyBytes = properties.secret().getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalStateException(
                    "JWT secret must be at least 32 bytes; configure easybi.jwt.secret in application.yml");
        }
        this.secretKey = Keys.hmacShaKeyFor(keyBytes);
    }

    /** 签发 Access Token，用于 API 鉴权（含 jti 供会话撤销校验）。 */
    public String createAccessToken(String userId, String username, String tenantId, String jti) {
        Instant now = Instant.now();
        Instant expiry = now.plusSeconds(properties.accessExpirationMinutes() * 60);
        String accessJti = jti != null && !jti.isBlank() ? jti : UUID.randomUUID().toString();
        return buildToken(userId, username, tenantId, now, expiry, "access", accessJti);
    }

    /** 签发 Refresh Token，仅用于 {@code POST /auth/refresh}。 */
    public String createRefreshToken(String userId, String username, String tenantId, String jti) {
        Instant now = Instant.now();
        Instant expiry = now.plusSeconds(properties.refreshExpirationDays() * 86400);
        String tokenJti = jti != null && !jti.isBlank() ? jti : UUID.randomUUID().toString();
        return buildToken(userId, username, tenantId, now, expiry, "refresh", tokenJti);
    }

    public Instant refreshTokenExpiry() {
        return Instant.now().plusSeconds(properties.refreshExpirationDays() * 86400L);
    }

    private String buildToken(String userId, String username, String tenantId,
                              Instant issuedAt, Instant expiry, String type, String jti) {
        var builder = Jwts.builder()
                .subject(username)
                .claim("uid", userId)
                .claim("tenantId", tenantId != null ? tenantId : "default")
                .claim("type", type)
                .issuedAt(Date.from(issuedAt))
                .expiration(Date.from(expiry));
        if (jti != null) {
            builder.claim("jti", jti);
        }
        return builder.signWith(secretKey).compact();
    }

    public Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    /** 仅 Access Token 可访问业务 API。 */
    public boolean isAccessToken(Claims claims) {
        return "access".equals(claims.get("type", String.class));
    }
}
