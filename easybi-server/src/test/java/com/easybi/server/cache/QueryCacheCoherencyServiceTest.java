package com.easybi.server.cache;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class QueryCacheCoherencyServiceTest {

    private QueryCacheCoherencyService coherency;

    @BeforeEach
    void setUp() {
        coherency = new QueryCacheCoherencyService(null);
    }

    @Test
    void stillValid_afterGlobalBump_returnsFalse() {
        var snapshot = coherency.capture("ds-1", "user-1");
        coherency.bumpGlobal();
        assertFalse(coherency.stillValid(snapshot, "ds-1", "user-1"));
    }

    @Test
    void stillValid_afterDatasetBump_returnsFalse() {
        var snapshot = coherency.capture("ds-1", "user-1");
        coherency.bumpDataset("ds-1");
        assertFalse(coherency.stillValid(snapshot, "ds-1", "user-1"));
    }

    @Test
    void stillValid_afterUserBump_returnsFalse() {
        var snapshot = coherency.capture("ds-1", "user-1");
        coherency.bumpUser("user-1");
        assertFalse(coherency.stillValid(snapshot, "ds-1", "user-1"));
    }

    @Test
    void stillValid_withoutBump_returnsTrue() {
        var snapshot = coherency.capture("ds-1", "user-1");
        assertTrue(coherency.stillValid(snapshot, "ds-1", "user-1"));
    }
}
