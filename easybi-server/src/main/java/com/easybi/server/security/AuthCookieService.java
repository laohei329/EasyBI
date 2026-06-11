package com.easybi.server.security;

import com.easybi.server.config.AuthProperties;
import com.easybi.server.config.JwtProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Arrays;
import java.util.Optional;

/**
 * HttpOnly Cookie 承载 Access / Refresh JWT（前端 JS 不可读）。
 */
@Service
public class AuthCookieService {

    public static final String ACCESS_COOKIE = "easybi_access_token";
    public static final String REFRESH_COOKIE = "easybi_refresh_token";
    /** 须为 /，否则浏览器不会在 /ws-stomp 握手时携带 Access Cookie */
    private static final String ACCESS_PATH = "/";
    private static final String REFRESH_PATH = "/api/v1/auth";

    private final JwtProperties jwtProperties;
    private final AuthProperties authProperties;

    public AuthCookieService(JwtProperties jwtProperties, AuthProperties authProperties) {
        this.jwtProperties = jwtProperties;
        this.authProperties = authProperties;
    }

    public void writeTokenCookies(HttpServletResponse response, String accessToken, String refreshToken) {
        addCookie(response, ACCESS_COOKIE, accessToken, ACCESS_PATH,
                Duration.ofMinutes(jwtProperties.accessExpirationMinutes()));
        addCookie(response, REFRESH_COOKIE, refreshToken, REFRESH_PATH,
                Duration.ofDays(jwtProperties.refreshExpirationDays()));
    }

    public void clearTokenCookies(HttpServletResponse response) {
        expireCookie(response, ACCESS_COOKIE, ACCESS_PATH);
        expireCookie(response, REFRESH_COOKIE, REFRESH_PATH);
    }

    public Optional<String> readAccessToken(HttpServletRequest request) {
        return readCookie(request, ACCESS_COOKIE);
    }

    public Optional<String> readRefreshToken(HttpServletRequest request) {
        return readCookie(request, REFRESH_COOKIE);
    }

    private void addCookie(HttpServletResponse response, String name, String value, String path,
                           Duration maxAge) {
        ResponseCookie cookie = ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(authProperties.cookieSecure())
                .sameSite(authProperties.cookieSameSite())
                .path(path)
                .maxAge(maxAge)
                .build();
        response.addHeader("Set-Cookie", cookie.toString());
    }

    private void expireCookie(HttpServletResponse response, String name, String path) {
        ResponseCookie cookie = ResponseCookie.from(name, "")
                .httpOnly(true)
                .secure(authProperties.cookieSecure())
                .sameSite(authProperties.cookieSameSite())
                .path(path)
                .maxAge(0)
                .build();
        response.addHeader("Set-Cookie", cookie.toString());
    }

    private static Optional<String> readCookie(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        return Arrays.stream(cookies)
                .filter(c -> name.equals(c.getName()))
                .map(Cookie::getValue)
                .filter(v -> v != null && !v.isBlank())
                .findFirst();
    }
}
