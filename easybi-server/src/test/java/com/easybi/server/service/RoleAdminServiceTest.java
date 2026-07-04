package com.easybi.server.service;

import com.easybi.server.entity.BiRole;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RoleAdminServiceTest {

    @Test
    void recognizesBuiltinRoleNames() {
        assertTrue(RoleAdminService.isBuiltinName("admin"));
        assertTrue(RoleAdminService.isBuiltinName("viewer"));
        assertFalse(RoleAdminService.isBuiltinName("analyst"));

        BiRole custom = new BiRole();
        custom.setId("role-custom");
        custom.setName("custom");
        assertFalse(RoleAdminService.isBuiltinRole(custom));

        BiRole seedAdmin = new BiRole();
        seedAdmin.setId("role-admin");
        seedAdmin.setName("renamed");
        assertTrue(RoleAdminService.isBuiltinRole(seedAdmin));
    }
}
