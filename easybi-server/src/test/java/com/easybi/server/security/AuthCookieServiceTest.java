package com.easybi.server.security;

import com.easybi.server.config.AuthProperties;
import com.easybi.server.config.JwtProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AuthCookieServiceTest {

    private AuthCookieService service;

    @BeforeEach
    void setUp() {
        JwtProperties jwt = new JwtProperties("secret-key-at-least-32-characters-long!!", 30, 7);
        AuthProperties auth = new AuthProperties(false, "Lax");
        service = new AuthCookieService(jwt, auth);
    }

    @Test
    void writeAndReadAccessCookie() {
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockHttpServletRequest request = new MockHttpServletRequest();
        service.writeTokenCookies(response, "access-jwt", "refresh-jwt");

        String setCookie = response.getHeader("Set-Cookie");
        assertTrue(setCookie.contains("easybi_access_token=access-jwt"));
        assertTrue(setCookie.contains("HttpOnly"));
        assertTrue(setCookie.contains("Path=/"));

        request.setCookies(new jakarta.servlet.http.Cookie(AuthCookieService.ACCESS_COOKIE, "access-jwt"));
        assertEquals("access-jwt", service.readAccessToken(request).orElseThrow());
    }

    @Test
    void clearCookiesExpiresMaxAgeZero() {
        MockHttpServletResponse response = new MockHttpServletResponse();
        service.clearTokenCookies(response);
        String header = response.getHeader("Set-Cookie");
        assertTrue(header.contains("Max-Age=0"));
    }
}
