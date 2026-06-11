package com.easybi.query;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class SQLInjectionGuardTest {

    @Test
    void allowsLegitimateUnionQuery() {
        assertDoesNotThrow(() -> SQLInjectionGuard.validate(
                "SELECT a FROM t1 UNION ALL SELECT b FROM t2"));
    }

    @Test
    void blocksCommentInjection() {
        assertThrows(Exception.class, () -> SQLInjectionGuard.validate("SELECT 1;-- drop"));
    }
}
