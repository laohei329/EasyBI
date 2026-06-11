package com.easybi.server.security;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TrustedProxyMatcherTest {

    @Test
    void matchesExactIp() {
        assertTrue(TrustedProxyMatcher.matches("127.0.0.1", List.of("127.0.0.1")));
        assertFalse(TrustedProxyMatcher.matches("10.0.0.5", List.of("127.0.0.1")));
    }

    @Test
    void matchesIpv4Cidr() {
        assertTrue(TrustedProxyMatcher.matches("10.1.2.3", List.of("10.0.0.0/8")));
        assertFalse(TrustedProxyMatcher.matches("203.0.113.1", List.of("10.0.0.0/8")));
    }

    @Test
    void matchesIpv6LoopbackCidr() {
        assertTrue(TrustedProxyMatcher.matches("::1", List.of("::1/128")));
        assertTrue(TrustedProxyMatcher.matches("0:0:0:0:0:0:0:1", List.of("::1/128")));
    }

    @Test
    void ignoresBlankEntries() {
        assertFalse(TrustedProxyMatcher.matches("127.0.0.1", List.of("", "  ")));
    }
}
