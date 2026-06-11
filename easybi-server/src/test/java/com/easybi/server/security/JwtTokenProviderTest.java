package com.easybi.server.security;

import com.easybi.server.config.JwtProperties;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

class JwtTokenProviderTest {

    @Test
    void accessTokenContainsTenantClaim() {
        JwtProperties props = new JwtProperties(
                "01234567890123456789012345678901",
                60,
                7);
        JwtTokenProvider provider = new JwtTokenProvider(props);

        String token = provider.createAccessToken("u1", "admin", "tenant-a", "access-jti-1");
        Claims claims = provider.parseClaims(token);

        assertEquals("u1", claims.get("uid", String.class));
        assertEquals("tenant-a", claims.get("tenantId", String.class));
        assertEquals("access-jti-1", claims.get("jti", String.class));
        assertEquals("access", claims.get("type", String.class));
        assertNotNull(claims.getExpiration());
        assertNull(claims.get("permissions", String.class));
        assertNull(claims.get("roles", String.class));
    }

    @Test
    void refreshTokenContainsJtiClaim() {
        JwtProperties props = new JwtProperties(
                "01234567890123456789012345678901",
                60,
                7);
        JwtTokenProvider provider = new JwtTokenProvider(props);

        String token = provider.createRefreshToken("u1", "admin", "tenant-a", "jti-1");
        Claims claims = provider.parseClaims(token);
        assertEquals("jti-1", claims.get("jti", String.class));
        assertEquals("refresh", claims.get("type", String.class));
        assertNull(claims.get("roles", String.class));
    }
}
