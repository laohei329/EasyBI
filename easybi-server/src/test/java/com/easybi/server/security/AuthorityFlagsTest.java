package com.easybi.server.security;

import com.easybi.common.constants.BuiltinRoles;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AuthorityFlagsTest {

    @Test
    void skipRowLevelUsesAdminRoleId() {
        assertTrue(AuthorityFlags.skipRowLevel(List.of(BuiltinRoles.ADMIN_ROLE_ID)));
        assertFalse(AuthorityFlags.skipRowLevel(List.of("admin")));
    }
}
