package com.easybi.server.security;

import com.easybi.server.mapper.BiRoleMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RolePermissionResolverTest {

    private final RolePermissionResolver resolver =
            new RolePermissionResolver(null, new ObjectMapper());

    @Test
    void parsePermissions_readsJsonArray() {
        var perms = resolver.parsePermissions(
                "[\"datasource:manage\",\"dashboard:view\"]");
        assertEquals(2, perms.size());
        assertTrue(perms.contains("datasource:manage"));
    }

    @Test
    void parsePermissions_blankReturnsEmpty() {
        assertTrue(resolver.parsePermissions(null).isEmpty());
        assertTrue(resolver.parsePermissions("").isEmpty());
    }

    @Test
    void parsePermissions_malformedJsonReturnsEmpty() {
        assertTrue(resolver.parsePermissions("{not-json").isEmpty());
    }
}
