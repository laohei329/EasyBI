package com.easybi.server.security;

import com.easybi.common.constants.BuiltinRoles;
import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiRole;
import com.easybi.server.mapper.BiUserRoleMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminGuardServiceTest {

    @Mock
    BiUserRoleMapper userRoleMapper;

    @InjectMocks
    AdminGuardService adminGuardService;

    @Test
    void ensureCallerCanAssignAdminRole_rejectsNonAdmin() {
        BiRole admin = new BiRole();
        admin.setId(BuiltinRoles.ADMIN_ROLE_ID);

        BizException ex = assertThrows(BizException.class, () ->
                adminGuardService.ensureCallerCanAssignAdminRole(List.of(admin), "user-1"));
        assertEquals(403, ex.getCode());
    }

    @Test
    void ensureCallerCanAssignAdminRole_allowsAdminCaller() {
        BiRole admin = new BiRole();
        admin.setId(BuiltinRoles.ADMIN_ROLE_ID);
        when(userRoleMapper.findRoleIdsByUserId("admin-1"))
                .thenReturn(List.of(BuiltinRoles.ADMIN_ROLE_ID));

        assertDoesNotThrow(() ->
                adminGuardService.ensureCallerCanAssignAdminRole(List.of(admin), "admin-1"));
    }
}
