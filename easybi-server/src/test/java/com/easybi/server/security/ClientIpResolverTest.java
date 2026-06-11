package com.easybi.server.security;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClientIpResolverTest {

    @Mock
    private HttpServletRequest request;

    @Test
    void prefersXForwardedForFromTrustedProxy() {
        ClientIpResolver resolver = new ClientIpResolver(new com.easybi.server.config.WebProperties(
                List.of(), List.of("127.0.0.1"), List.of()));
        when(request.getRemoteAddr()).thenReturn("127.0.0.1");
        when(request.getHeader("X-Forwarded-For")).thenReturn("203.0.113.1, 10.0.0.1");
        assertEquals("203.0.113.1", resolver.resolve(request));
    }

    @Test
    void prefersXForwardedForFromTrustedCidr() {
        ClientIpResolver resolver = new ClientIpResolver(new com.easybi.server.config.WebProperties(
                List.of(), List.of("10.0.0.0/8"), List.of()));
        when(request.getRemoteAddr()).thenReturn("10.0.0.5");
        when(request.getHeader("X-Forwarded-For")).thenReturn("203.0.113.9, 10.0.0.1");
        assertEquals("203.0.113.9", resolver.resolve(request));
    }

    @Test
    void ignoresSpoofedXForwardedForWhenProxyNotTrusted() {
        ClientIpResolver resolver = new ClientIpResolver(new com.easybi.server.config.WebProperties(
                List.of(), List.of(), List.of()));
        when(request.getRemoteAddr()).thenReturn("203.0.113.5");
        assertEquals("203.0.113.5", resolver.resolve(request));
    }

    @Test
    void fallsBackToRemoteAddr() {
        ClientIpResolver resolver = new ClientIpResolver(new com.easybi.server.config.WebProperties(
                List.of(), List.of(), List.of()));
        when(request.getRemoteAddr()).thenReturn("127.0.0.1");
        assertEquals("127.0.0.1", resolver.resolve(request));
    }
}
