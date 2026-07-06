package com.easybi.server.service;

import com.easybi.common.constants.BuiltinRoles;
import com.easybi.common.constants.PermissionCatalog;
import com.easybi.common.exception.BizException;
import com.easybi.server.dto.RoleUpdateRequest;
import com.easybi.server.entity.BiRole;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserRoleMapper;
import com.easybi.server.security.RolePermissionResolver;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.query.QueryCacheInvalidator;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoleAdminServiceBuiltinTest {

    @Mock
    BiRoleMapper roleMapper;
    @Mock
    BiUserRoleMapper userRoleMapper;
    @Mock
    UserContextService userContextService;
    @Mock
    RolePermissionResolver permissionResolver;
    @Mock
    ObjectMapper objectMapper;
    @Mock
    QueryCacheInvalidator queryCacheInvalidator;

    @InjectMocks
    RoleAdminService roleAdminService;

    @Test
    void isBuiltinRoleUsesRoleIdNotDisplayName() {
        BiRole customNamedAdmin = new BiRole();
        customNamedAdmin.setId("role-custom");
        customNamedAdmin.setName("admin");
        assertFalse(RoleAdminService.isBuiltinRole(customNamedAdmin));

        BiRole seedAdmin = new BiRole();
        seedAdmin.setId(BuiltinRoles.ADMIN_ROLE_ID);
        seedAdmin.setName("renamed-admin");
        assertTrue(RoleAdminService.isBuiltinRole(seedAdmin));
    }

    @Test
    void updateRejectsBuiltinRolePermissionChange() {
        BiRole admin = new BiRole();
        admin.setId(BuiltinRoles.ADMIN_ROLE_ID);
        admin.setName("admin");
        when(roleMapper.selectById(BuiltinRoles.ADMIN_ROLE_ID)).thenReturn(admin);

        BizException ex = assertThrows(BizException.class, () ->
                roleAdminService.update(BuiltinRoles.ADMIN_ROLE_ID,
                        new RoleUpdateRequest(null, PermissionCatalog.ALL)));
        assertEquals(400, ex.getCode());
        verify(roleMapper, never()).updateById(any(BiRole.class));
    }
}
