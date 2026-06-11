package com.easybi.server.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ActiveAccessTokenServiceTest {

    private ActiveAccessTokenService service;

    @BeforeEach
    void setUp() {
        service = new ActiveAccessTokenService(null);
    }

    @Test
    void tracksActiveJtiPerUser() {
        service.setActiveJti("user-1", "jti-a", 30);
        assertTrue(service.isActive("user-1", "jti-a"));
        assertFalse(service.isActive("user-1", "jti-b"));
    }

    @Test
    void invalidateUserClearsActiveJti() {
        service.setActiveJti("user-1", "jti-a", 30);
        service.invalidateUser("user-1");
        assertFalse(service.isActive("user-1", "jti-a"));
    }
}
