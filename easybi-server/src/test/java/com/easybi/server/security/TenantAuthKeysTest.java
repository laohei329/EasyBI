package com.easybi.server.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class TenantAuthKeysTest {

    @Test
    void compositeRoundTrip() {
        String composite = TenantAuthKeys.composite("default", "admin");
        assertEquals("default", TenantAuthKeys.tenantFromComposite(composite));
        assertEquals("admin", TenantAuthKeys.usernameFromComposite(composite));
    }
}
