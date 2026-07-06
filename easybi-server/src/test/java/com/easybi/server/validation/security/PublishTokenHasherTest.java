package com.easybi.server.validation.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PublishTokenHasherTest {

    private static final String PLAIN = "0123456789abcdef0123456789abcdef";

    @Test
    void hash_isDeterministic64Hex() {
        String hash = PublishTokenHasher.hash(PLAIN);
        assertEquals(64, hash.length());
        assertTrue(PublishTokenHasher.isStoredHash(hash));
        assertEquals(hash, PublishTokenHasher.hash(PLAIN));
    }

    @Test
    void legacyPlainDetection() {
        assertTrue(PublishTokenHasher.isLegacyPlainToken(PLAIN));
        assertFalse(PublishTokenHasher.isLegacyPlainToken(PublishTokenHasher.hash(PLAIN)));
        assertEquals(PLAIN, PublishTokenHasher.toNotifyPlainToken(PLAIN));
        assertNull(PublishTokenHasher.toNotifyPlainToken(PublishTokenHasher.hash(PLAIN)));
    }
}
