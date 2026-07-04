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
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminGuardServiceTest {

    @Mock
    BiUserRoleMapper userRoleMapper;

    @InjectMocks
    AdminGuardService adminGuardService;

    @Test
    void rejectsDisablingLastActiveAdmin() {
        when(userRoleMapper.findRoleIdsByUserId("user-admin")).thenReturn(List.of(BuiltinRoles.ADMIN_ROLE_ID));
        when(userRoleMapper.countActiveUsersByRoleId(BuiltinRoles.ADMIN_ROLE_ID)).thenReturn(1L);

        assertThrows(BizException.class, () -> adminGuardService.ensureNotLastActiveAdmin("user-admin"));
    }

    @Test
    void allowsDisablingWhenAnotherAdminExists() {
        when(userRoleMapper.findRoleIdsByUserId("user-admin")).thenReturn(List.of(BuiltinRoles.ADMIN_ROLE_ID));
        when(userRoleMapper.countActiveUsersByRoleId(BuiltinRoles.ADMIN_ROLE_ID)).thenReturn(2L);

        assertDoesNotThrow(() -> adminGuardService.ensureNotLastActiveAdmin("user-admin"));
    }

    @Test
    void rejectsRemovingAdminRoleFromLastAdmin() {
        BiRole viewer = new BiRole();
        viewer.setId(BuiltinRoles.VIEWER_ROLE_ID);
        when(userRoleMapper.findRoleIdsByUserId("user-admin")).thenReturn(List.of(BuiltinRoles.ADMIN_ROLE_ID));
        when(userRoleMapper.countActiveUsersByRoleId(BuiltinRoles.ADMIN_ROLE_ID)).thenReturn(1L);

        assertThrows(
                BizException.class,
                () -> adminGuardService.ensureAdminRoleRetained("user-admin", List.of(viewer)));
    }
}
